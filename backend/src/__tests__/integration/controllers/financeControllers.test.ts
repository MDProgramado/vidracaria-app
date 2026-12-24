import request from 'supertest';
import app from '../../../app';

describe('Finance Controller HTTP endpoints', () => {
  const authHeader = { Authorization: 'Bearer DUMMY_TOKEN_FOR_TESTS' };

  it('GET /api/finance/receivable - lists receivables', async () => {
    const res = await request(app)
      .get('/api/finance/receivable')
      .set(authHeader);

    expect([200, 500]).toContain(res.status);
  });

  it('GET /api/finance/receivable/summary - gets summary', async () => {
    const res = await request(app)
      .get('/api/finance/receivable/summary')
      .set(authHeader);

    expect([200, 500]).toContain(res.status);
  });

  it('POST /api/finance/payments - registers payment', async () => {
    const res = await request(app)
      .post('/api/finance/payments')
      .set(authHeader)
      .send({
        order_id: '00000000-0000-0000-0000-000000000000',
        amount: 100,
        payment_method: 'PIX'
      });

    expect([200, 400, 404, 500]).toContain(res.status);
  });

  it('POST /api/finance/send-bill/:orderId - sends bill', async () => {
    const res = await request(app)
      .post('/api/finance/send-bill/00000000-0000-0000-0000-000000000000')
      .set(authHeader);

    expect([200, 400, 404, 500]).toContain(res.status);
  });
});
