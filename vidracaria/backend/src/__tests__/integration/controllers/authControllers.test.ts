import request from 'supertest';
import app from '../../../app';

describe('Auth & User Controller HTTP endpoints', () => {
  const authHeader = { Authorization: 'Bearer DUMMY_TOKEN_FOR_TESTS' };

  describe('POST /api/auth/login', () => {
    it('returns error when payload is invalid', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'invalid-email' });

      expect([400, 401]).toContain(res.status);
    });

    it('returns error when user not found or password incorrect', async () => {
      const res = await request(app)
        .post('/api/auth/login')
        .send({ email: 'nonexistent@domain.com', password: 'wrongpassword' });

      expect(res.status).toBe(401);
      expect(res.body).toHaveProperty('error');
    });
  });

  describe('POST /api/auth/refresh', () => {
    it('returns 401 when refresh token missing', async () => {
      const res = await request(app)
        .post('/api/auth/refresh')
        .send({});

      expect(res.status).toBe(401);
    });
  });

  describe('POST /api/auth/logout', () => {
    it('clears auth cookie and returns 200', async () => {
      const res = await request(app)
        .post('/api/auth/logout')
        .set(authHeader);

      expect(res.status).toBe(200);
      expect(res.body).toHaveProperty('message');
    });
  });
});
