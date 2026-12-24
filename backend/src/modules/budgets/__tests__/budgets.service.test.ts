import db from '../../../config/database';
import { budgetService } from '../budgets.service';

describe('Budgets Service', () => {
  let clientId: string;
  let budgetId: string;
  const phone = `119${Math.floor(Math.random() * 100000000).toString().padStart(8, '0')}`;

  beforeEach(async () => {
    await db.raw('CREATE SEQUENCE IF NOT EXISTS budget_number_seq START 100');

    await db('budget_items').del();
    await db('work_orders').del();
    await db('budgets').del();
    await db('clients').del();

    const [client] = await db('clients').insert({ name: 'Budget Service Client', phone, type: 'PF' }).returning('*');
    clientId = client.id;

    const [budget] = await db('budgets').insert({
      client_id: clientId,
      number: 101,
      status: 'EM_ELABORACAO',
      subtotal: 500,
      total: 500,
      validity_days: 15
    }).returning('*');
    budgetId = budget.id;

    await db('budget_items').insert({
      budget_id: budgetId,
      item_type: 'VIDRO',
      description: 'Vidro Teste',
      quantity: 1,
      unit: 'm2',
      unit_price: 500,
      total_price: 500,
      sort_order: 0
    });
  });

  afterAll(async () => {
    await db('budget_items').del();
    await db('work_orders').del();
    await db('budgets').del();
    await db('clients').del();
  });

  it('should get budget by id with items and client', async () => {
    const budget = await budgetService.getBudget(budgetId);
    expect(budget).toBeDefined();
    expect(budget?.id).toBe(budgetId);
    expect(budget?.items).toHaveLength(1);
    expect(budget?.client.name).toBe('Budget Service Client');
  });

  it('should list budgets with client name', async () => {
    const res = await budgetService.listBudgets();
    expect(res.data.length).toBeGreaterThan(0);
    expect(res.data[0]).toHaveProperty('client_name');
  });

  it('should update budget discount and items when status is EM_ELABORACAO', async () => {
    const updated = await budgetService.updateBudget(budgetId, {
      discount_type: 'PERCENT',
      discount_value: 10,
      obs: 'Observação teste',
      items: [
        {
          item_type: 'VIDRO',
          product_id: undefined,
          description: 'Vidro Editado',
          quantity: 2,
          unit: 'm2',
          unit_price: 300,
          is_custom: true
        }
      ]
    });

    expect(updated).toBeDefined();
    expect(Number(updated.subtotal)).toBe(600); // 2 * 300
    expect(Number(updated.total)).toBe(540); // 600 - 10%
    expect(updated.obs).toBe('Observação teste');
  });

  it('should reject update if budget status is not EM_ELABORACAO (ANTI-004)', async () => {
    await budgetService.updateStatus(budgetId, { status: 'APROVADO_OS_GERADA' as any });

    await expect(
      budgetService.updateBudget(budgetId, { obs: 'Tentativa de edição' })
    ).rejects.toThrow('ANTI-004');
  });

  it('should update budget status', async () => {
    const updated = await budgetService.updateStatus(budgetId, { status: 'ENVIADO_AGUARDANDO_APROVACAO' as any });
    expect(updated).toBeDefined();
    expect(updated.status).toBe('ENVIADO_AGUARDANDO_APROVACAO');
  });
});
