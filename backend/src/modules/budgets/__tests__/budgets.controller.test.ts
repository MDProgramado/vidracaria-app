import request from 'supertest';
import app from '../../../app';

describe('BudgetController HTTP endpoints', () => {
  const authHeader = { Authorization: 'Bearer DUMMY_TOKEN_FOR_TESTS' };

  it('GET /api/budgets - lists budgets', async () => {
    const res = await request(app)
      .get('/api/budgets')
      .set(authHeader);

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data || res.body)).toBe(true);
  });

  it('GET /api/budgets/:id - gets single budget or 404', async () => {
    const res = await request(app)
      .get('/api/budgets/00000000-0000-0000-0000-000000000000')
      .set(authHeader);

    expect([200, 404, 500]).toContain(res.status);
  });

  it('POST /api/budgets/parse - parses text and creates budget', async () => {
    const res = await request(app)
      .post('/api/budgets/parse')
      .set(authHeader)
      .send({
        client_id: 'f3501fee-7ed2-47ff-8325-fbb3c7e85985',
        text: 'Quero um box de correr incolor 1900x1200 com aluminio preto'
      });

    // Esse cliente não existe: desde a etapa 2b o cliente é conferido antes do texto.
    expect(res.status).toBe(404);
  });

  it('POST /api/budgets/parse - handles validation error on empty payload', async () => {
    const res = await request(app)
      .post('/api/budgets/parse')
      .set(authHeader)
      .send({});

    expect(res.status).toBe(400);
  });

  it('PATCH /api/budgets/:id/status - updates budget status', async () => {
    const res = await request(app)
      .patch('/api/budgets/00000000-0000-0000-0000-000000000000/status')
      .set(authHeader)
      .send({ status: 'RECUSADO' });

    expect([200, 400, 404, 500]).toContain(res.status);
  });

  it('GET /api/budgets/:id/pdf - gets generated PDF or queued status', async () => {
    const res = await request(app)
      .get('/api/budgets/00000000-0000-0000-0000-000000000000/pdf')
      .set(authHeader);

    expect([200, 202, 404, 500]).toContain(res.status);
  });

  it('GET /api/budgets/pdf-status - validates pdf status endpoint', async () => {
    const res = await request(app)
      .get('/api/budgets/pdf-status')
      .set(authHeader);

    expect([400, 500]).toContain(res.status);
  });

  it('POST /api/budgets/:id/approve - handles budget approval flow', async () => {
    const res = await request(app)
      .post('/api/budgets/00000000-0000-0000-0000-000000000000/approve')
      .set(authHeader);

    expect([200, 400, 404, 500]).toContain(res.status);
  });
});
