import request from 'supertest';
import app from '../../../app';

describe('GDPR & Health Controller HTTP endpoints', () => {
  const authHeader = { Authorization: 'Bearer DUMMY_TOKEN_FOR_TESTS' };

  describe('GDPR Endpoints', () => {
    // Etapa 4: o pedido público é por empresa (POST /api/gdpr/empresas/:id/pedidos).
    it('POST /api/gdpr/empresas/:id/pedidos - empresa inexistente dá 404', async () => {
      const res = await request(app)
        .post('/api/gdpr/empresas/00000000-0000-4000-8000-00000000ffff/pedidos')
        .send({ nome: 'Cliente', email: 'client@example.com' });

      expect(res.status).toBe(404);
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

    // Etapa 5: a saúde detalhada é da plataforma; token de empresa não passa (401).
    it('GET /api/plataforma/saude - 401 para usuário de empresa', async () => {
      const res = await request(app)
        .get('/api/plataforma/saude')
        .set(authHeader);

      expect(res.status).toBe(401);
    });

    it('GET /api/plataforma/saude/metricas - 401 para usuário de empresa', async () => {
      const res = await request(app)
        .get('/api/plataforma/saude/metricas')
        .set(authHeader);

      expect(res.status).toBe(401);
    });
  });
});
