import request from 'supertest';
import app from '../../../app';

describe('Dashboard Controller HTTP endpoints', () => {
  const authHeader = { Authorization: 'Bearer DUMMY_TOKEN_FOR_TESTS' };

  it('GET /api/dashboard/summary - tests different period filters', async () => {
    for (const period of ['7d', '30d', '90d', '12m']) {
      const res = await request(app)
        .get(`/api/dashboard/summary?period=${period}`)
        .set(authHeader);

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('revenue');
    }
  });

  it('GET /api/dashboard/revenue-chart - gets chart data', async () => {
    const res = await request(app)
      .get('/api/dashboard/revenue-chart')
      .set(authHeader);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body)).toBe(true);
  });

  it('GET /api/dashboard/top-products - tests period filters', async () => {
    for (const period of ['7d', '30d', '90d', '12m']) {
      const res = await request(app)
        .get(`/api/dashboard/top-products?period=${period}`)
        .set(authHeader);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    }
  });

  it('GET /api/dashboard/pending-payments - gets pending payments summary', async () => {
    const res = await request(app)
      .get('/api/dashboard/pending-payments')
      .set(authHeader);

    expect(res.status).toBe(200);
    expect(res.body).toHaveProperty('totalPending');
  });
});
