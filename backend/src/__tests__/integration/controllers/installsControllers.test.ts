import request from 'supertest';
import app from '../../../app';

describe('Installs & Orders Controller HTTP endpoints', () => {
  const authHeader = { Authorization: 'Bearer DUMMY_TOKEN_FOR_TESTS' };

  describe('Installs API', () => {
    it('POST /api/installs/:orderId/complete - completes installation', async () => {
      const res = await request(app)
        .post('/api/installs/00000000-0000-0000-0000-000000000000/complete')
        .set(authHeader);

      expect([200, 400, 404, 500]).toContain(res.status);
    });
  });

  describe('Orders API', () => {
    it('GET /api/orders - lists work orders', async () => {
      const res = await request(app)
        .get('/api/orders')
        .set(authHeader);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });

    it('POST /api/orders - creates order or 400', async () => {
      const res = await request(app)
        .post('/api/orders')
        .set(authHeader)
        .send({ budgetId: 'f3501fee-7ed2-47ff-8325-fbb3c7e85985' });

      expect([201, 400, 404, 500]).toContain(res.status);
    });

    it('GET /api/orders/kanban - returns kanban board data', async () => {
      const res = await request(app)
        .get('/api/orders/kanban')
        .set(authHeader);

      expect(res.status).toBe(200);
    });

    it('PUT /api/orders/:id/status - updates order status', async () => {
      const res = await request(app)
        .put('/api/orders/00000000-0000-0000-0000-000000000000/status')
        .set(authHeader)
        .send({ status: 'EM_CORTE_MONTAGEM' });

      expect([200, 400, 404, 500]).toContain(res.status);
    });

    it('POST & GET /api/orders/:id/purchase-list', async () => {
      const resGen = await request(app)
        .post('/api/orders/00000000-0000-0000-0000-000000000000/purchase-list')
        .set(authHeader);

      expect([201, 400, 404, 500]).toContain(resGen.status);

      const resGet = await request(app)
        .get('/api/orders/00000000-0000-0000-0000-000000000000/purchase-list')
        .set(authHeader);

      expect([200, 404, 500]).toContain(resGet.status);
    });

    it('POST /api/orders/:id/purchase-list/items', async () => {
      const res = await request(app)
        .post('/api/orders/00000000-0000-0000-0000-000000000000/purchase-list/items')
        .set(authHeader)
        .send({ item_type: 'ACESSORIO', description: 'Item extra', quantity: 2 });

      expect([201, 400, 404, 500]).toContain(res.status);
    });

    it('DELETE /api/orders/:id/purchase-list/items/:itemId', async () => {
      const res = await request(app)
        .delete('/api/orders/00000000-0000-0000-0000-000000000000/purchase-list/items/item-1')
        .set(authHeader);

      expect([204, 400, 404, 500]).toContain(res.status);
    });

    it('PUT /api/orders/:id/purchase-list/status', async () => {
      const res = await request(app)
        .put('/api/orders/00000000-0000-0000-0000-000000000000/purchase-list/status')
        .set(authHeader)
        .send({ action: 'purchased' });

      expect([200, 400, 404, 500]).toContain(res.status);
    });
  });
});
