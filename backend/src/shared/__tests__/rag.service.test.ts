import db from '../../config/database';
import { itNaEmpresa } from '../../__tests__/helpers/empresaDeTeste';
import { retrieveRelevantDocs, formatRagContext, sanitizeSearchText, RagDocument } from '../rag.service';
import { suggestPrices } from '../ai.service';
import { TEMPLATE_COMPANY_ID } from '../companies';

describe('RAG Service', () => {
  let clientId: string;
  let budgetId: string;
  let glassId: string;
  let accessoryId: string;
  let templateId: string;
  let createdLogId: string | null = null;

  const unique = Date.now();
  const budgetNumber = (unique % 1000000) + 1000;

  beforeAll(async () => {
    // Autolimpeza: descarta lixo de execuções anteriores (o teste compartilha o
    // banco de testes e alguma execução abortada pode deixar linhas para trás).
    await db('ai_learning_logs').del();
    await db('budget_items').del();
    // Ordens de serviço de outras suítes prendem os orçamentos (FK restrict).
    // Pagamentos prendem as ordens. Apaga nessa ordem.
    await db('payments').whereNotNull('order_id').del();
    await db('work_orders').del();
    await db('budgets').del();
    await db('template_items').del();
    await db('product_templates').del();
    await db('clients').where('name', 'like', 'Maria Teste %').del();

    // Cliente
    const [client] = await db('clients').insert({
      company_id: TEMPLATE_COMPANY_ID,
      name: `Maria Teste ${unique}`,
      phone: `119${unique}`.slice(0, 11),
      type: 'PF',
    }).returning('*');
    clientId = client.id;

    // Vidro temperado
    const [glass] = await db('glass_prices').insert({
      company_id: TEMPLATE_COMPANY_ID,
      name: 'Vidro Temperado Incolor',
      category: 'Temperado',
      thickness_mm: 8,
      cost_price: 200,
      sell_price: 400,
    }).returning('*');
    glassId = glass.id;

    const [accessory] = await db('accessories').insert({
      company_id: TEMPLATE_COMPANY_ID,
      name: 'Kit Box 4 Folhas',
      category: 'KIT',
      unit: 'un',
      cost_price: 300,
      sell_price: 435,
    }).returning('*');
    accessoryId = accessory.id;

    // Template Box de Correr 4 Folhas
    const [template] = await db('product_templates').insert({
      company_id: TEMPLATE_COMPANY_ID,
      name: `Box de Correr 4 Folhas ${unique}`,
      category: 'BOX',
      default_glass_id: glassId,
      glass_editable: true,
      is_active: true,
    }).returning('*');
    templateId = template.id;

    await db('template_items').insert([
      { company_id: TEMPLATE_COMPANY_ID, template_id: templateId, item_type: 'ACESSORIO', product_id: accessoryId, quantity_type: 'FIXO', quantity_value: 1, is_required: true, sort_order: 0 },
      { company_id: TEMPLATE_COMPANY_ID, template_id: templateId, item_type: 'MAO_DE_OBRA', product_id: null, quantity_type: 'METRO_QUADRADO', quantity_value: 1, is_required: true, sort_order: 1 },
    ]);

    // Orçamento 1 (Box Correr)
    const [budget] = await db('budgets').insert({
      company_id: TEMPLATE_COMPANY_ID,
      client_id: clientId,
      number: budgetNumber,
      status: 'EM_ELABORACAO',
      subtotal: 2859.2,
      total: 2859.2,
      validity_days: 7,
      search_text: `orcamento ${budgetNumber} maria teste box correr 4 folhas 200x200 temp 8mm`,
    }).returning('*');
    budgetId = budget.id;

    await db('budget_items').insert([
      {
        company_id: TEMPLATE_COMPANY_ID,
        budget_id: budgetId,
        item_type: 'VIDRO',
        description: 'Box Correr 4F 200x200 temp 8mm',
        quantity: 4,
        unit: 'm2',
        unit_price: 400,
        total_price: 1600,
        is_custom: false,
        sort_order: 0,
        search_text: 'VIDRO box correr 4f 200x200 temp 8mm',
      },
      {
        company_id: TEMPLATE_COMPANY_ID,
        budget_id: budgetId,
        item_type: 'ACESSORIO',
        description: 'Kit Box 4 Folhas',
        quantity: 1,
        unit: 'un',
        unit_price: 435,
        total_price: 435,
        is_custom: false,
        sort_order: 1,
        search_text: 'ACESSORIO kit box 4 folhas',
      },
      {
        company_id: TEMPLATE_COMPANY_ID,
        budget_id: budgetId,
        item_type: 'MAO_DE_OBRA',
        description: 'Instalação Box 4 Folhas',
        quantity: 4,
        unit: 'm2',
        unit_price: 125,
        total_price: 500,
        is_custom: false,
        sort_order: 2,
        search_text: 'MAO DE OBRA instalacao box 4 folhas',
      },
    ]);

    // Log de aprendizado da IA (feedback ajustado)
    const [log] = await db('ai_learning_logs').insert({
      company_id: TEMPLATE_COMPANY_ID,
      budget_id: budgetId,
      interaction_text: 'Box temperado 8mm 200x200',
      ai_suggestion: JSON.stringify({ price: 400 }),
      final_value: JSON.stringify({ price: 380 }),
      feedback: 'AJUSTADO',
      search_text: 'Box temperado 8mm 200x200',
    }).returning('*');
    createdLogId = log.id;
  });

  it('should sanitize search text removing accents and special characters', () => {
    expect(sanitizeSearchText('Box Correr 4F 200x200 Temperado 8mm!')).toBe('box correr 4f 200x200 temperado 8mm');
    expect(sanitizeSearchText('Fechamento de Sacada com Porta')).toBe('fechamento de sacada com porta');
  });

  itNaEmpresa('should retrieve the relevant box budget for query "box 4 folhas 200x200"', async () => {
    const docs = await retrieveRelevantDocs('box 4 folhas 200x200', 5);
    expect(docs.length).toBeGreaterThan(0);

    const hasBudget = docs.some((d) => d.source === 'budget' && d.metadata.id === budgetId);
    expect(hasBudget).toBe(true);

    const hasTemplate = docs.some((d) => d.source === 'template' && d.metadata.id === templateId);
    expect(hasTemplate).toBe(true);
  });

  itNaEmpresa('should retrieve learning log and item docs for box temperado 8mm', async () => {
    const docs = await retrieveRelevantDocs('box temperado 8mm', 5);
    expect(docs.some((d) => d.source === 'learning_log' && d.metadata.id === createdLogId)).toBe(true);
    expect(docs.some((d) => d.source === 'item')).toBe(true);
    // Ordenado por score desc
    for (let i = 1; i < docs.length; i++) {
      expect(docs[i - 1].score).toBeGreaterThanOrEqual(docs[i].score);
    }
  });

  itNaEmpresa('should return empty array for unrelated query', async () => {
    const docs = await retrieveRelevantDocs('xyz inexistente 12345 qqcoisa totalmente fora', 5);
    expect(docs.some((d) => d.metadata.id === budgetId)).toBe(false);
  });

  itNaEmpresa('should format the RAG context with the correct section headers and fields', async () => {
    const docs = await retrieveRelevantDocs('box 4 folhas 200x200', 5);
    const context = formatRagContext(docs);

    expect(context).toContain('EXEMPLOS DE ORÇAMENTOS ANTERIORES:');
    expect(context).toContain('TEMPLATES RELACIONADOS:');
    expect(context).toContain('HISTÓRICO DE SUGESTÕES DA IA:');
    expect(context).toContain('Orçamento');
    expect(context).toContain('Box');
    expect(context).toContain(`Total R$`);
  });

  it('should return empty string when no docs', () => {
    expect(formatRagContext([])).toBe('');
  });
});

describe('RAG integration with AiService', () => {
  const originalFetch = global.fetch;
  const originalKey = process.env.OPENROUTER_API_KEY;
  const originalProvider = process.env.AI_PROVIDER;

  beforeAll(() => {
    process.env.OPENROUTER_API_KEY = 'sk-test-key';
    process.env.AI_PROVIDER = 'openrouter';
  });

  afterAll(() => {
    global.fetch = originalFetch;
    process.env.OPENROUTER_API_KEY = originalKey;
    process.env.AI_PROVIDER = originalProvider;
  });

  itNaEmpresa('should include the RAG context in the OpenRouter prompt', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        choices: [
          {
            message: {
              content: JSON.stringify({
                vidro_price_per_m2: 400,
                accessory_prices: {},
                labor_price: 0,
                confidence: 'high',
              }),
            },
          },
        ],
      }),
    }) as any;

    const result = await suggestPrices(
      { tipo_produto: 'BOX', tipo_vidro: 'Temperado', espessura_mm: 8, largura_cm: 200, altura_cm: 200 },
      ['Kit Box 4 Folhas'],
      'PADRAO',
      'box 4 folhas 200x200'
    );

    expect(result).not.toBeNull();

    const [url, init] = (global.fetch as jest.Mock).mock.calls[0];
    expect(url).toBe('https://openrouter.ai/api/v1/chat/completions');
    const body = JSON.parse((init as any).body);
    const userContent: string = body.messages[1].content;
    expect(userContent).toContain('CONTEXTO DA VIDRAÇARIA:');
    expect(userContent).toContain('EXEMPLOS DE ORÇAMENTOS ANTERIORES:');
  });
});

afterAll(async () => {
  // Limpeza tolerantemente: nunca falha o suite se o pool estiver esgotado.
  const cleanup = async (fn: () => Promise<unknown>) => {
    try {
      await fn();
    } catch {
      /* ignore */
    }
  };
  await cleanup(() => db('ai_learning_logs').del());
  await cleanup(() => db('budget_items').del());
  await cleanup(() => db('template_items').del());
  await cleanup(() => db('budgets').del());
  await cleanup(() => db('product_templates').del());
  await cleanup(() => db('glass_prices').del());
  await cleanup(() => db('accessories').del());
  await cleanup(() => db('clients').where('name', 'like', 'Maria Teste %').del());
});
