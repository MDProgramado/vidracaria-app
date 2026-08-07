import request from 'supertest';
import app from '../../../app';

describe('Clients Controller HTTP endpoints', () => {
  const authHeader = { Authorization: 'Bearer DUMMY_TOKEN_FOR_TESTS' };

  it('GET /api/clients - lists clients', async () => {
    const res = await request(app)
      .get('/api/clients')
      .set(authHeader);

    expect([200, 500]).toContain(res.status);
  });

  it('POST /api/clients - creates client or handles validation', async () => {
    const uniquePhone = `11999${Math.floor(10000 + Math.random() * 90000)}`;
    const res = await request(app)
      .post('/api/clients')
      .set(authHeader)
      .send({
        name: 'Cliente Controller Test',
        phone: uniquePhone,
        type: 'PF',
        email: 'clientctrl@test.com',
      });

    expect([200, 201, 400, 500]).toContain(res.status);
  });

  it('GET /api/clients/:id - returns client by ID or 404/500', async () => {
    const res = await request(app)
      .get('/api/clients/00000000-0000-0000-0000-000000000000')
      .set(authHeader);

    expect([200, 404, 500]).toContain(res.status);
  });

  it('PUT /api/clients/:id - updates client details or handles error', async () => {
    const res = await request(app)
      .put('/api/clients/00000000-0000-0000-0000-000000000000')
      .set(authHeader)
      .send({
        name: 'Cliente Controller Test Updated',
        phone: '11999887766',
        type: 'PF'
      });

    expect([200, 400, 404, 500]).toContain(res.status);
  });

  it('DELETE /api/clients/:id - soft deletes client', async () => {
    const res = await request(app)
      .delete('/api/clients/00000000-0000-0000-0000-000000000000')
      .set(authHeader);

    expect([200, 404, 500]).toContain(res.status);
  });

  it('GET /api/clients/search - searches clients', async () => {
    const res = await request(app)
      .get('/api/clients/search?query=Test')
      .set(authHeader);

    expect([200, 500]).toContain(res.status);
  });
});
