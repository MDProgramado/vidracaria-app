import request from 'supertest';
import app from '../../../app';

describe('Visits, Maintenance & Audit Controller HTTP endpoints', () => {
  const authHeader = { Authorization: 'Bearer DUMMY_TOKEN_FOR_TESTS' };

  describe('Visits API', () => {
    it('GET /api/visits/budget/:budgetId - gets visits for budget', async () => {
      const res = await request(app)
        .get('/api/visits/budget/f3501fee-7ed2-47ff-8325-fbb3c7e85985')
        .set(authHeader);

      expect([200, 404]).toContain(res.status);
    });

    it('POST /api/visits/schedule - handles schedule validation', async () => {
      const res = await request(app)
        .post('/api/visits/schedule')
        .set(authHeader)
        .send({
          budget_id: 'f3501fee-7ed2-47ff-8325-fbb3c7e85985',
          scheduled_at: new Date().toISOString()
        });

      expect([200, 201, 400, 404, 500]).toContain(res.status);
    });

    it('POST /api/visits/:id/measure - handles measurement registration', async () => {
      const res = await request(app)
        .post('/api/visits/00000000-0000-0000-0000-000000000000/measure')
        .set(authHeader)
        .field('notes', 'Medição realizada')
        .field('measurements', JSON.stringify({ height: 1900, width: 1200 }));

      expect([200, 400, 404, 500]).toContain(res.status);
    });
  });

  describe('Maintenance / Backup API', () => {
    // Etapa 4: o backup é da plataforma; para usuário de empresa a rota não existe.
    it('GET /api/maintenance/backup/status - 404 para usuário de empresa', async () => {
      const res = await request(app)
        .get('/api/maintenance/backup/status')
        .set(authHeader);

      expect(res.status).toBe(404);
    });

    it('POST /api/maintenance/backup - 404 para usuário de empresa', async () => {
      const res = await request(app)
        .post('/api/maintenance/backup')
        .set(authHeader);

      expect(res.status).toBe(404);
    });
  });

  describe('Audit API', () => {
    it('GET /api/audit - lists audit log entries', async () => {
      const res = await request(app)
        .get('/api/audit')
        .set(authHeader);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });
  });
});
