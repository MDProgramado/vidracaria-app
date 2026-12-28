/**
 * Etapa 2a: login e renovação levam a empresa e barram empresa bloqueada
 * (seções 7.5 e 7.6 do desenho). Rotas reais, banco real.
 */
import request from 'supertest';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import app from '../../app';
import db from '../../config/database';

const EMAIL = 'login-b@teste.local';
const SENHA = 'SenhaB12345';
const BLOQUEIO = { error: 'Acesso suspenso. Fale com o suporte.', code: 'EMPRESA_BLOQUEADA' };
// O mesmo valor de reserva que auth.service.ts usa quando a variável não existe.
const REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'super-refresh-secret-key';

let empresaB: string;
let usuarioB: string;

async function bloquear(sim: boolean) {
  await db('companies')
    .where({ id: empresaB })
    .update(sim ? { status: 'BLOQUEADA', blocked_reason: 'Teste' } : { status: 'ATIVA', blocked_reason: null });
}

function entrar(senha = SENHA) {
  return request(app).post('/api/auth/login').send({ email: EMAIL, password: senha });
}

function cookieDe(res: request.Response): string {
  const cookies = res.headers['set-cookie'] as unknown as string[];
  const refresh = cookies.find((c) => c.startsWith('refreshToken='));
  if (!refresh) throw new Error('login sem cookie refreshToken');
  return refresh.split(';')[0];
}

describe('login e renovação com a empresa', () => {
  beforeAll(async () => {
    const [b] = await db('companies').insert({ name: 'Empresa B do login' }).returning('id');
    empresaB = b.id;
    const [u] = await db('users')
      .insert({
        name: 'Admin da B',
        email: EMAIL,
        password_hash: await bcrypt.hash(SENHA, 10),
        role: 'ADMIN',
        company_id: empresaB,
      })
      .returning('id');
    usuarioB = u.id;
  });

  afterAll(async () => {
    await db('users').where({ id: usuarioB }).del();
    await db('companies').where({ id: empresaB }).del();
  });

  it('login devolve token com a empresa do usuário', async () => {
    const res = await entrar();
    expect(res.status).toBe(200);
    expect((jwt.decode(res.body.accessToken) as any).companyId).toBe(empresaB);
    expect(res.body.user.companyId).toBe(empresaB);
  });

  it('login de empresa bloqueada: 403 com a mensagem do desenho', async () => {
    await bloquear(true);
    try {
      const res = await entrar();
      expect(res.status).toBe(403);
      expect(res.body).toEqual(BLOQUEIO);
    } finally {
      await bloquear(false);
    }
  });

  it('senha errada em empresa bloqueada não revela o bloqueio', async () => {
    await bloquear(true);
    try {
      const res = await entrar('senha-errada');
      expect(res.status).toBe(401);
      expect(res.body.error).toBe('E-mail ou senha inválidos');
    } finally {
      await bloquear(false);
    }
  });

  it('renovação devolve token com a empresa', async () => {
    const login = await entrar();
    const res = await request(app).post('/api/auth/refresh').set('Cookie', cookieDe(login));
    expect(res.status).toBe(200);
    expect((jwt.decode(res.body.accessToken) as any).companyId).toBe(empresaB);
  });

  it('renovação com refresh token antigo, sem companyId, devolve token com a empresa', async () => {
    const antigo = jwt.sign({ userId: usuarioB, role: 'ADMIN', teamMemberId: null }, REFRESH_SECRET, {
      expiresIn: '7d',
    });
    const res = await request(app).post('/api/auth/refresh').set('Cookie', `refreshToken=${antigo}`);
    expect(res.status).toBe(200);
    expect((jwt.decode(res.body.accessToken) as any).companyId).toBe(empresaB);
  });

  it('renovação de empresa bloqueada: 403', async () => {
    const login = await entrar();
    await bloquear(true);
    try {
      const res = await request(app).post('/api/auth/refresh').set('Cookie', cookieDe(login));
      expect(res.status).toBe(403);
      expect(res.body).toEqual(BLOQUEIO);
      const apagou = ((res.headers['set-cookie'] as unknown as string[]) ?? []).some((c) =>
        c.startsWith('refreshToken=;'),
      );
      expect(apagou).toBe(true);
    } finally {
      await bloquear(false);
    }
  });
});
