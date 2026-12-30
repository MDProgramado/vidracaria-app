import db from '../../../config/database';
import { budgetService } from '../budgets.service';
import { ordersService } from '../../orders/orders.service';
import { itNaEmpresa } from '../../../__tests__/helpers/empresaDeTeste';
import { TEMPLATE_COMPANY_ID } from '../../../shared/companies';

describe('Budgets Service', () => {
  let clientId: string;
  let budgetId: string;
  const phone = `119${Math.floor(Math.random() * 100000000).toString().padStart(8, '0')}`;

  beforeEach(async () => {
    await db.raw('CREATE SEQUENCE IF NOT EXISTS budget_number_seq START 100');

    await db('budget_items').del();
    await db('schedule_events').del();
    await db('payments').del();
    await db('work_orders').del();
    await db('budgets').del();
    await db('clients').del();

    const [client] = await db('clients').insert({ company_id: TEMPLATE_COMPANY_ID, name: 'Budget Service Client', phone, type: 'PF' }).returning('*');
    clientId = client.id;

    const [budget] = await db('budgets').insert({
      company_id: TEMPLATE_COMPANY_ID,
      client_id: clientId,
      number: 101,
      status: 'EM_ELABORACAO',
      subtotal: 500,
      total: 500,
      validity_days: 15
    }).returning('*');
    budgetId = budget.id;

    await db('budget_items').insert({
      company_id: TEMPLATE_COMPANY_ID,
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
    await db('schedule_events').del();
    await db('payments').del();
    await db('work_orders').del();
    await db('budgets').del();
    await db('clients').del();
  });

  itNaEmpresa('should get budget by id with items and client', async () => {
    const budget = await budgetService.getBudget(budgetId);
    expect(budget).toBeDefined();
    expect(budget?.id).toBe(budgetId);
    expect(budget?.items).toHaveLength(1);
    expect(budget?.client.name).toBe('Budget Service Client');
  });

  itNaEmpresa('should list budgets with client name', async () => {
    const res = await budgetService.listBudgets();
    expect(res.data.length).toBeGreaterThan(0);
    expect(res.data[0]).toHaveProperty('client_name');
  });

  itNaEmpresa('should update budget discount and items when status is EM_ELABORACAO', async () => {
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

  itNaEmpresa('should reject update if budget status is not EM_ELABORACAO (ANTI-004)', async () => {
    await budgetService.updateStatus(budgetId, { status: 'APROVADO_OS_GERADA' as any });

    await expect(
      budgetService.updateBudget(budgetId, { obs: 'Tentativa de edição' })
    ).rejects.toThrow('ANTI-004');
  });

  itNaEmpresa('should update budget status', async () => {
    const updated = await budgetService.updateStatus(budgetId, { status: 'ENVIADO_AGUARDANDO_APROVACAO' as any });
    expect(updated).toBeDefined();
    expect(updated.status).toBe('ENVIADO_AGUARDANDO_APROVACAO');
  });

  describe('deleteBudget', () => {
    itNaEmpresa('exclui orçamento sem OS', async () => {
      await budgetService.deleteBudget(budgetId);
      const row = await db('budgets').where('id', budgetId).first();
      expect(row.deleted_at).not.toBeNull();
    });

    itNaEmpresa('leva junto a OS, os pagamentos e a agenda (exclusão lógica)', async () => {
      await db('budgets').where('id', budgetId).update({ status: 'APROVADO_OS_GERADA' });
      const [order] = await db('work_orders')
        .insert({ company_id: TEMPLATE_COMPANY_ID, budget_id: budgetId, number: 9101, status: 'AGUARDANDO_COMPRA' })
        .returning('*');
      await db('payments').insert([
        { company_id: TEMPLATE_COMPANY_ID, order_id: order.id, amount: 100, payment_type: 'ENTRADA', method: 'PIX' },
        { company_id: TEMPLATE_COMPANY_ID, budget_id: budgetId, amount: 50, payment_type: 'ENTRADA', method: 'DINHEIRO' },
      ]);
      const start = new Date(Date.now() + 86400000);
      await db('schedule_events').insert({
        company_id: TEMPLATE_COMPANY_ID,
        order_id: order.id,
        event_type: 'INSTALL',
        start_time: start,
        end_time: new Date(start.getTime() + 3600000),
      });

      await budgetService.deleteBudget(budgetId);

      const os = await db('work_orders').where('id', order.id).first();
      expect(os.deleted_at).not.toBeNull();
      const livePayments = await db('payments').whereNull('deleted_at').where(q => q.where('order_id', order.id).orWhere('budget_id', budgetId));
      expect(livePayments).toHaveLength(0);
      const liveEvents = await db('schedule_events').whereNull('deleted_at').where('order_id', order.id);
      expect(liveEvents).toHaveLength(0);

      // Some da Produção (Kanban)
      const orders = await ordersService.listOrders();
      expect(orders.map((o: any) => o.id)).not.toContain(order.id);
    });

    itNaEmpresa('responde 409 se já foi excluído e 404 se não existe', async () => {
      await budgetService.deleteBudget(budgetId);
      await expect(budgetService.deleteBudget(budgetId)).rejects.toMatchObject({ statusCode: 409 });
      await expect(
        budgetService.deleteBudget('00000000-0000-0000-0000-000000000000'),
      ).rejects.toMatchObject({ statusCode: 404 });
    });
  });
});
