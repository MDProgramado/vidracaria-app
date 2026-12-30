import request from 'supertest';
import app from '../../app';
import db from '../../config/database';
import { createClient, createTemplate, createGlass, createBudget } from '../factories/budgetFactory';
import { TEMPLATE_COMPANY_ID } from '../../shared/companies';

describe('Budget Integration Flow - Regression Tests', () => {
  let token: string;
  let testClient: any;
  let testTemplate: any;
  let testGlass: any;

  const originalFetch = global.fetch;
  const originalKey = process.env.OPENROUTER_API_KEY;
  const originalProvider = process.env.AI_PROVIDER;

  beforeAll(async () => {
    // Simulando login com token de teste reconhecido pelo middleware
    token = 'DUMMY_TOKEN_FOR_TESTS';

    process.env.AI_PROVIDER = 'openrouter';
    // Evita chamadas reais à OpenRouter durante os testes.
    global.fetch = jest.fn().mockRejectedValue(new Error('network disabled in tests')) as any;

    // Preparando dados
    testClient = await createClient();
    testTemplate = await createTemplate();
    testGlass = await createGlass();
  });

  afterAll(async () => {
    process.env.AI_PROVIDER = originalProvider;
    process.env.OPENROUTER_API_KEY = originalKey;
    global.fetch = originalFetch;
    // Cleanup na ordem correta (respeitar FK: work_orders → budgets → clients)
    if (testClient?.id) {
      // 1. Buscar orçamentos do cliente para deletar dependências
      const budgets = await db('budgets').where('client_id', testClient.id).select('id');
      const budgetIds = budgets.map((b: any) => b.id);

      if (budgetIds.length > 0) {
        // 2. Deletar work_orders que referenciam esses budgets
        const orders = await db('work_orders').whereIn('budget_id', budgetIds).select('id');
        const orderIds = orders.map((o: any) => o.id);
        if (orderIds.length > 0) {
          await db('purchase_lists').whereIn('order_id', orderIds).del();
          await db('work_orders').whereIn('id', orderIds).del();
        }
        // 3. Agora sim deletar os orçamentos
        await db('budgets').whereIn('id', budgetIds).del();
      }
      await db('clients').where('id', testClient.id).del();
    }
    if (testGlass?.id) {
      await db('glass_prices').where('id', testGlass.id).del();
    }
    if (testTemplate?.id) {
      await db('product_templates').where('id', testTemplate.id).del();
    }
  });

  it('1. Should create a full happy path budget', async () => {
    const payload = {
      client_id: testClient.id,
      text: 'Janela Temperado 8mm Incolor 150x200 1un Sala'
    };

    const createRes = await request(app)
      .post('/api/budgets/parse')
      .set('Authorization', `Bearer ${token}`)
      .send(payload);

    expect(createRes.status).toBe(200);
    expect(createRes.body.budget).toBeDefined();
    expect(createRes.body.budget.status).toBe('EM_ELABORACAO');
    const budgetId = createRes.body.budget.id;

    // Approve the budget
    const approveRes = await request(app)
      .post(`/api/budgets/${budgetId}/approve`)
      .set('Authorization', `Bearer ${token}`)
      .send();

    expect(approveRes.status).toBe(200);
    
    const fetchRes = await request(app)
      .get(`/api/budgets/${budgetId}`)
      .set('Authorization', `Bearer ${token}`);
      
    expect(fetchRes.body.status).toBe('APROVADO_OS_GERADA');
  });

  it('2. Should handle rejected budget properly', async () => {
    const budget = await createBudget(testClient.id, 'EM_ELABORACAO');
    
    const rejectRes = await request(app)
      .put(`/api/budgets/${budget.id}/status`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'RECUSADO' });

    expect(rejectRes.status).toBe(200);

    const fetchRes = await request(app)
      .get(`/api/budgets/${budget.id}`)
      .set('Authorization', `Bearer ${token}`);
      
    expect(fetchRes.body.status).toBe('RECUSADO');
  });

  it('3.5 Should mark item with ai_suggested when database price is missing', async () => {
    // Vidro cadastrado sem preço de venda -> simula tabela de preços incompleta.
    const [noPriceGlass] = await db('glass_prices').insert({
      company_id: TEMPLATE_COMPANY_ID,
      name: 'Vidro Temperado Sem Preço',
      category: 'Temperado',
      // 5 mm não existe nos seeds: o parser só encontra este vidro sem preço.
      thickness_mm: 5,
      cost_price: 0,
      sell_price: 0,
    }).returning('*');

    // Configura a IA e simula uma resposta válida do OpenRouter (sem rede).
    process.env.OPENROUTER_API_KEY = 'sk-test-key';
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: JSON.stringify({
                vidro_price_per_m2: 315,
                accessory_prices: {},
                labor_price: 0,
                confidence: 'medium',
              }),
            },
          },
        ],
      }),
    }) as any;

    try {
      const createRes = await request(app)
        .post('/api/budgets/parse')
        .set('Authorization', `Bearer ${token}`)
        .send({
          client_id: testClient.id,
          text: 'Janela Temperado 5mm Incolor 150x200 1un Sala'
        });

// eslint-disable-next-line no-console
      if (createRes.status !== 200) console.log('3.5 BODY:', JSON.stringify(createRes.body), createRes.text || '');
      expect(createRes.status).toBe(200);
      expect(createRes.body.budget).toBeDefined();
      expect(createRes.body.budget).toBeDefined();

      const glassItems = createRes.body.items.filter((i: any) => i.item_type === 'VIDRO');
      expect(glassItems.length).toBeGreaterThan(0);

      const suggestedItem = glassItems.find((i: any) => String(i.product_id) === String(noPriceGlass.id));
      expect(suggestedItem).toBeDefined();
      expect(suggestedItem.ai_suggested).toBe(true);
      expect(['high', 'medium', 'low']).toContain(suggestedItem.ai_confidence);
      expect(Number(suggestedItem.unit_price)).toBeGreaterThan(0);
    } finally {
      global.fetch = jest.fn().mockRejectedValue(new Error('network disabled in tests')) as any;
      process.env.OPENROUTER_API_KEY = originalKey;
      await db('glass_prices').where('id', noPriceGlass.id).del();
    }
  });

  it('6. Should NOT fabricate a price when AI is unavailable', async () => {
    // Vidro sem preço cadastrado e IA indisponível (sem chave) -> ANTI-001.
    const [noPriceGlass] = await db('glass_prices').insert({
      company_id: TEMPLATE_COMPANY_ID,
      name: 'Vidro Temperado Sem IA',
      category: 'Temperado',
      // 5 mm não existe nos seeds: o parser só encontra este vidro sem preço.
      thickness_mm: 5,
      cost_price: 0,
      sell_price: 0,
    }).returning('*');

    delete process.env.OPENROUTER_API_KEY;

    try {
      const before = await db('budgets')
        .where('client_id', testClient.id)
        .count('id as total')
        .first();

      const createRes = await request(app)
        .post('/api/budgets/parse')
        .set('Authorization', `Bearer ${token}`)
        .send({
          client_id: testClient.id,
          text: 'Janela Temperado 5mm Incolor 150x200 1un Sala'
        });

      expect(createRes.status).toBe(400);
      expect(String(createRes.body.error || '')).toContain('ANTI-001');

      const after = await db('budgets')
        .where('client_id', testClient.id)
        .count('id as total')
        .first();

      expect(Number(after?.total)).toBe(Number(before?.total));
    } finally {
      if (originalKey) process.env.OPENROUTER_API_KEY = originalKey;
      await db('glass_prices').where('id', noPriceGlass.id).del();
    }
  });

  it('4. Should clear ai_suggested when item price is manually adjusted', async () => {
    // Cria item com ai_suggested=true (preço advindo da IA).
    const budget = await createBudget(testClient.id, 'EM_ELABORACAO');
    const [aiItem] = await db('budget_items').insert({
      company_id: TEMPLATE_COMPANY_ID,
      budget_id: budget.id,
      item_type: 'ACESSORIO',
      description: 'Puxador Cromado',
      quantity: 1,
      unit: 'un',
      unit_price: 38,
      total_price: 38,
      is_custom: false,
      sort_order: 0,
      ai_suggested: true,
      ai_confidence: 'medium',
    }).returning('*');

    const adjustRes = await request(app)
      .put(`/api/budget-items/${aiItem.id}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ unit_price: 45, ai_suggested: false });

    expect(adjustRes.status).toBe(200);
    expect(Number(adjustRes.body.unit_price)).toBe(45);
    expect(adjustRes.body.ai_suggested).toBe(false);
    expect(adjustRes.body.ai_confidence).toBeNull();
  });

  it('5. Changing global price should not affect existing budget', async () => {
    // Given an existing budget
    const budget = await createBudget(testClient.id, 'EM_ELABORACAO');
    const initialPrice = Number(budget.total);

    // When global glass price changes
    await db('glass_prices').where('id', testGlass.id).update({ sell_price: 9999 });

    // Then existing budget price remains the same
    const fetchRes = await request(app)
      .get(`/api/budgets/${budget.id}`)
      .set('Authorization', `Bearer ${token}`);
      
    expect(Number(fetchRes.body.total)).toBe(initialPrice);
  });
});

