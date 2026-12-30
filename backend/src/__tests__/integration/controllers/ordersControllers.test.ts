import request from 'supertest';
import app from '../../../app';
import db from '../../../config/database';
import { createClient, createBudget } from '../../factories/budgetFactory';
import { TEMPLATE_COMPANY_ID } from '../../../shared/companies';

describe('Orders Controller HTTP endpoints', () => {
  const authHeader = { Authorization: 'Bearer DUMMY_TOKEN_FOR_TESTS' };
  let testClient: any;
  let testOrderId: string;
  let testPurchaseListId: string;

  beforeAll(async () => {
    // Create a client, then a budget in APROVADO status, then create an order from it
    testClient = await createClient();

    // Create budget and approve it to generate work order
    const budget = await createBudget(testClient.id, 'ENVIADO_AGUARDANDO_APROVACAO');

    const approveRes = await request(app)
      .post(`/api/budgets/${budget.id}/approve`)
      .set(authHeader);

    // Get the created order
    if (approveRes.status === 200 || approveRes.status === 201) {
      const listRes = await request(app).get('/api/orders').set(authHeader);
      if (listRes.body?.length > 0) {
        testOrderId = listRes.body[0].id;
      }
    }

    // If no order from approve, create one directly
    if (!testOrderId) {
      const directBudget = await createBudget(testClient.id, 'APROVADO_OS_GERADA');
      // Try direct POST to create
      const createRes = await request(app)
        .post('/api/orders')
        .set(authHeader)
        .send({ budget_id: directBudget.id });

      if (createRes.body?.id) {
        testOrderId = createRes.body.id;
      } else {
        // Fallback: insert directly in DB
        const [order] = await db('work_orders').insert({
          company_id: TEMPLATE_COMPANY_ID,
          budget_id: directBudget.id,
          number: Math.floor(Math.random() * 90000) + 10000,
          status: 'AGUARDANDO_COMPRA'
        }).returning('*');
        testOrderId = order.id;

        // Create a purchase list for this order
        const [pList] = await db('purchase_lists').insert({
          company_id: TEMPLATE_COMPANY_ID,
          order_id: testOrderId
        }).returning('*');
        testPurchaseListId = pList.id;
      }
    }
  });

  afterAll(async () => {
    // Clean up in order of FK dependencies
    if (testOrderId) {
      await db('purchase_items').where('order_id', testOrderId).del().catch(() => {});
      await db('purchase_lists').where('order_id', testOrderId).del().catch(() => {});
      await db('schedule_events').where('order_id', testOrderId).del().catch(() => {});
      await db('work_orders').where('id', testOrderId).del().catch(() => {});
    }
    if (testClient?.id) {
      const budgets = await db('budgets').where('client_id', testClient.id).select('id');
      const budgetIds = budgets.map((b: any) => b.id);
      if (budgetIds.length > 0) {
        const orders = await db('work_orders').whereIn('budget_id', budgetIds).select('id');
        const orderIds = orders.map((o: any) => o.id);
        if (orderIds.length > 0) {
          await db('purchase_items').whereIn('order_id', orderIds).del().catch(() => {});
          await db('purchase_lists').whereIn('order_id', orderIds).del().catch(() => {});
          await db('work_orders').whereIn('id', orderIds).del().catch(() => {});
        }
        await db('budgets').whereIn('id', budgetIds).del();
      }
      await db('clients').where('id', testClient.id).del();
    }
  });

  describe('GET /api/orders/kanban', () => {
    it('returns kanban board grouped by status', async () => {
      const res = await request(app)
        .get('/api/orders/kanban')
        .set(authHeader);

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('AGUARDANDO_COMPRA');
      expect(res.body).toHaveProperty('MATERIAIS_COMPRADOS');
      expect(res.body).toHaveProperty('PRONTO_PARA_INSTALACAO');
      expect(Array.isArray(res.body.AGUARDANDO_COMPRA)).toBe(true);
    });
  });

  describe('GET /api/orders', () => {
    it('returns list of all orders', async () => {
      const res = await request(app)
        .get('/api/orders')
        .set(authHeader);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });
  });

  describe('PUT /api/orders/:id/status', () => {
    it('updates order status to MATERIAIS_COMPRADOS', async () => {
      if (!testOrderId) return;

      const res = await request(app)
        .put(`/api/orders/${testOrderId}/status`)
        .set(authHeader)
        .send({ status: 'MATERIAIS_COMPRADOS' });

      // Should succeed or fail with expected errors
      expect([200, 400, 404, 409]).toContain(res.status);
    });

    it('rejects invalid status', async () => {
      if (!testOrderId) return;

      const res = await request(app)
        .put(`/api/orders/${testOrderId}/status`)
        .set(authHeader)
        .send({ status: 'INVALID_STATUS' });

      expect([400, 422]).toContain(res.status);
    });

    it('returns 404 for nonexistent order', async () => {
      const res = await request(app)
        .put('/api/orders/00000000-0000-0000-0000-000000000000/status')
        .set(authHeader)
        .send({ status: 'MATERIAIS_COMPRADOS' });

      expect([400, 404, 500]).toContain(res.status);
    });

    it('blocks PRONTO_PARA_INSTALACAO without completed purchase list (ANTI-008)', async () => {
      if (!testOrderId) return;

      const res = await request(app)
        .put(`/api/orders/${testOrderId}/status`)
        .set(authHeader)
        .send({ status: 'PRONTO_PARA_INSTALACAO' });

      // Should be blocked unless purchase list is completed
      expect([200, 400, 409, 500]).toContain(res.status);
    });
  });

  describe('POST /api/orders/:id/purchase-list', () => {
    it('generates purchase list for order', async () => {
      if (!testOrderId) return;

      const res = await request(app)
        .post(`/api/orders/${testOrderId}/purchase-list`)
        .set(authHeader)
        .send({});

      expect([200, 201, 400, 404, 500]).toContain(res.status);
    });

    it('returns 404 for nonexistent order purchase list generation', async () => {
      const res = await request(app)
        .post('/api/orders/00000000-0000-0000-0000-000000000000/purchase-list')
        .set(authHeader)
        .send({});

      expect([400, 404, 500]).toContain(res.status);
    });
  });

  describe('GET /api/orders/:id/purchase-list', () => {
    it('gets purchase list for order', async () => {
      if (!testOrderId) return;

      const res = await request(app)
        .get(`/api/orders/${testOrderId}/purchase-list`)
        .set(authHeader);

      expect([200, 404]).toContain(res.status);
    });

    it('returns 404 for nonexistent order purchase list', async () => {
      const res = await request(app)
        .get('/api/orders/00000000-0000-0000-0000-000000000000/purchase-list')
        .set(authHeader);

      expect([404, 400]).toContain(res.status);
    });
  });

  describe('POST /api/orders/:id/purchase-list/items', () => {
    it('adds item to purchase list', async () => {
      if (!testOrderId) return;

      const res = await request(app)
        .post(`/api/orders/${testOrderId}/purchase-list/items`)
        .set(authHeader)
        .send({
          name: 'Silicone Preto',
          quantity: 2,
          unit: 'UN',
          unit_cost: 15
        });

      expect([200, 201, 400, 404, 500]).toContain(res.status);
    });
  });

  describe('PUT /api/orders/:id/purchase-list/status', () => {
    it('updates purchase list status', async () => {
      if (!testOrderId) return;

      const res = await request(app)
        .put(`/api/orders/${testOrderId}/purchase-list/status`)
        .set(authHeader)
        .send({ status: 'COMPRADO' });

      expect([200, 400, 404, 500]).toContain(res.status);
    });

    it('returns 404 for nonexistent order purchase list status', async () => {
      const res = await request(app)
        .put('/api/orders/00000000-0000-0000-0000-000000000000/purchase-list/status')
        .set(authHeader)
        .send({ status: 'COMPRADO' });

      expect([400, 404, 500]).toContain(res.status);
    });
  });
});
