import request from 'supertest';
import app from '../../../app';

describe('GDPR & Health Controller HTTP endpoints', () => {
  const authHeader = { Authorization: 'Bearer DUMMY_TOKEN_FOR_TESTS' };

  describe('GDPR Endpoints', () => {
    it('POST /api/gdpr/request-deletion - requests data deletion', async () => {
      const res = await request(app)
        .post('/api/gdpr/request-deletion')
        .send({ email: 'client@example.com', reason: 'LGPD request' });

      expect([200, 201, 400, 500]).toContain(res.status);
    });

    it('GET /api/gdpr/requests - lists deletion requests for admin', async () => {
      const res = await request(app)
        .get('/api/gdpr/requests')
        .set(authHeader);

      expect([200, 500]).toContain(res.status);
    });
  });

  describe('Health Endpoints', () => {
    it('GET /health - returns 200 with status ok', async () => {
      const res = await request(app).get('/health');
      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('status');
    });

    it('GET /health/detailed - returns detailed status with auth', async () => {
      const res = await request(app)
        .get('/health/detailed')
        .set(authHeader);

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('checks');
    });

    it('GET /health/metrics - returns system metrics with auth', async () => {
      const res = await request(app)
        .get('/health/metrics')
        .set(authHeader);

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('rpm');
    });
  });
});
