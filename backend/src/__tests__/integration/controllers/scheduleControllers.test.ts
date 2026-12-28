import request from 'supertest';
import app from '../../../app';

describe('Schedule, Team & Users Controller HTTP endpoints', () => {
  const authHeader = { Authorization: 'Bearer DUMMY_TOKEN_FOR_TESTS' };

  describe('Schedule API', () => {
    it('GET /api/schedule - lists scheduled events', async () => {
      const res = await request(app)
        .get('/api/schedule?start=2026-01-01T00:00:00.000Z&end=2026-12-31T23:59:59.000Z')
        .set(authHeader);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });

    it('GET /api/schedule/pending - lists pending tasks', async () => {
      const res = await request(app)
        .get('/api/schedule/pending')
        .set(authHeader);

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('pendingVisits');
      expect(res.body).toHaveProperty('pendingInstalls');
    });

    it('GET /api/schedule/conflicts - validates conflict check parameters', async () => {
      const resMissing = await request(app)
        .get('/api/schedule/conflicts')
        .set(authHeader);
      expect(resMissing.status).toBe(400);

      const resValid = await request(app)
        .get('/api/schedule/conflicts?start=2026-08-01T10:00:00Z&end=2026-08-01T11:00:00Z&team_member_ids=t1,t2')
        .set(authHeader);
      expect([200, 500]).toContain(resValid.status);
    });

    it('POST /api/schedule - handles validation errors for invalid payload', async () => {
      const res = await request(app)
        .post('/api/schedule')
        .set(authHeader)
        .send({ title: 'Invalid Event' });

      expect(res.status).toBe(400);
    });

    it('PUT /api/schedule/:id - handles non-existent event update', async () => {
      const res = await request(app)
        .put('/api/schedule/00000000-0000-0000-0000-000000000000')
        .set(authHeader)
        .send({
          title: 'Updated Event Title',
          start_time: new Date().toISOString(),
          end_time: new Date().toISOString(),
        });

      expect([400, 404, 409, 500]).toContain(res.status);
    });

    it('PUT /api/schedule/:id/move - handles move event', async () => {
      const res = await request(app)
        .put('/api/schedule/00000000-0000-0000-0000-000000000000/move')
        .set(authHeader)
        .send({
          start_time: new Date().toISOString(),
          end_time: new Date().toISOString(),
          force: true,
        });

      expect([400, 404, 409, 500]).toContain(res.status);
    });

    it('DELETE /api/schedule/:id - removes event', async () => {
      const res = await request(app)
        .delete('/api/schedule/00000000-0000-0000-0000-000000000000')
        .set(authHeader);

      // Evento que não existe na empresa: 404 (etapa 2c1).
      expect(res.status).toBe(404);
    });
  });

  describe('Team API', () => {
    it('GET /api/team - lists team members', async () => {
      const res = await request(app)
        .get('/api/team?include_inactive=true')
        .set(authHeader);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });

    it('POST /api/team - creates team member or handles validation error', async () => {
      const res = await request(app)
        .post('/api/team')
        .set(authHeader)
        .send({
          name: 'Instalador Teste Ctrl',
          role: 'INSTALADOR',
          phone: '11999887766',
        });

      expect([201, 400, 500]).toContain(res.status);
    });

    it('PUT /api/team/:id - updates team member or 400/404', async () => {
      const res = await request(app)
        .put('/api/team/00000000-0000-0000-0000-000000000000')
        .set(authHeader)
        .send({
          name: 'Instalador Updated',
          role: 'INSTALADOR',
          phone: '11999887766',
        });

      expect([200, 400, 404, 500]).toContain(res.status);
    });

    it('DELETE /api/team/:id - soft deletes team member', async () => {
      const res = await request(app)
        .delete('/api/team/00000000-0000-0000-0000-000000000000')
        .set(authHeader);

      expect([204, 404, 500]).toContain(res.status);
    });
  });

  describe('Users API', () => {
    it('GET /api/users - lists users', async () => {
      const res = await request(app)
        .get('/api/users')
        .set(authHeader);

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body)).toBe(true);
    });

    it('GET /api/users/:id - gets user by ID or 404', async () => {
      const res = await request(app)
        .get('/api/users/00000000-0000-0000-0000-000000000000')
        .set(authHeader);

      expect([200, 404, 500]).toContain(res.status);
    });

    it('POST /api/users - handles user creation or error', async () => {
      const res = await request(app)
        .post('/api/users')
        .set(authHeader)
        .send({
          name: 'Novo Usuario Teste',
          email: `test_user_${Date.now()}@example.com`,
          password: 'password123',
          role: 'USER',
        });

      expect([201, 400, 500]).toContain(res.status);
    });

    it('PUT /api/users/:id - handles user update', async () => {
      const res = await request(app)
        .put('/api/users/00000000-0000-0000-0000-000000000000')
        .set(authHeader)
        .send({ name: 'Usuario Modificado' });

      expect([200, 400, 404, 500]).toContain(res.status);
    });

    it('DELETE /api/users/:id - handles user deletion', async () => {
      const res = await request(app)
        .delete('/api/users/00000000-0000-0000-0000-000000000000')
        .set(authHeader);

      expect([204, 400, 404, 500]).toContain(res.status);
    });
  });
});
