import request from 'supertest';
import app from '../../app';
import db from '../../config/database';
import { createClient, createTemplate, createGlass, createBudget } from '../factories/budgetFactory';

describe('Budget Integration Flow - Regression Tests', () => {
  let token: string;
  let testClient: any;
  let testTemplate: any;
  let testGlass: any;

  beforeAll(async () => {
    // Simulando login com token de teste reconhecido pelo middleware
    token = 'DUMMY_TOKEN_FOR_TESTS';
    
    // Preparando dados
    testClient = await createClient();
    testTemplate = await createTemplate();
    testGlass = await createGlass();
  });

  afterAll(async () => {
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

  it('3. Changing global price should not affect existing budget', async () => {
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

