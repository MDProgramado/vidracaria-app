/**
 * Etapa 5: login separado da plataforma (seção 7.6 do desenho).
 * "token próprio (`scope: 'platform'`), que não serve nas rotas das empresas".
 */
import jwt from 'jsonwebtoken';
import request from 'supertest';
import app from '../../../app';
import db from '../../../config/database';
import { criarOuTrocarAdmin } from '../../../database/scripts/criarAdminDaPlataforma';
import { apagarEmpresaDeTeste, criarEmpresaDeTeste } from '../../../__tests__/helpers/empresaDeTeste';
import { conexaoComoUsuarioDoApp } from '../../../__tests__/helpers/usuarioDoApp';

const EMAIL = `plataforma-${Date.now()}@teste.local`;
let senha: string;
let empresa: Awaited<ReturnType<typeof criarEmpresaDeTeste>>;

async function entrar(email: string, password: string) {
  return request(app).post('/api/plataforma/login').send({ email, password });
}

describe('login da plataforma', () => {
  // Dentro do describe: o afterAll do setup.ts fecha o banco depois deste.
  beforeAll(async () => {
    ({ senha } = await criarOuTrocarAdmin(EMAIL, 'Admin de teste', db));
    empresa = await criarEmpresaDeTeste('Empresa do login da plataforma');
  });

  afterAll(async () => {
    await db('platform_admins').where('email', 'like', 'plataforma-%@teste.local').del();
    await db('platform_admins').where('email', 'like', 'apagado-%@teste.local').del();
    await apagarEmpresaDeTeste(empresa.companyId);
  });

  it('login com senha certa devolve token de plataforma', async () => {
    const res = await entrar(EMAIL, senha);
    expect(res.status).toBe(200);
    const token = jwt.decode(res.body.token) as Record<string, unknown>;
    expect(token.scope).toBe('platform');
    expect(typeof token.adminId).toBe('string');
    expect(token).not.toHaveProperty('companyId');
    expect(res.body.admin).toEqual({ id: token.adminId, name: 'Admin de teste', email: EMAIL });
  });

  it('o e-mail é aceito com maiúsculas e espaços', async () => {
    const res = await entrar(`  ${EMAIL.toUpperCase()} `, senha);
    expect(res.status).toBe(200);
  });

  it('senha errada e e-mail desconhecido dão a mesma resposta', async () => {
    const errada = await entrar(EMAIL, 'senha-errada');
    const desconhecido = await entrar('ninguem@teste.local', senha);
    expect(errada.status).toBe(401);
    expect(desconhecido.status).toBe(401);
    expect(errada.body).toEqual({ error: 'E-mail ou senha inválidos' });
    expect(desconhecido.body).toEqual(errada.body);
  });

  it('token da plataforma não abre rota de empresa', async () => {
    const { body } = await entrar(EMAIL, senha);
    const res = await request(app).get('/api/clients').set('Authorization', `Bearer ${body.token}`);
    expect(res.status).toBe(401);
  });

  it('com o token, /eu devolve o admin', async () => {
    const { body } = await entrar(EMAIL, senha);
    const res = await request(app).get('/api/plataforma/eu').set('Authorization', `Bearer ${body.token}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ id: body.admin.id, name: 'Admin de teste', email: EMAIL });
  });

  it('token de empresa não abre rota da plataforma', async () => {
    const res = await request(app)
      .get('/api/plataforma/eu')
      .set('Authorization', `Bearer ${empresa.token}`);
    expect(res.status).toBe(401);
  });

  it('sem token, a rota da plataforma dá 401', async () => {
    const res = await request(app).get('/api/plataforma/eu');
    expect(res.status).toBe(401);
  });

  it('token de um admin apagado não vale', async () => {
    const email = `apagado-${Date.now()}@teste.local`;
    const criado = await criarOuTrocarAdmin(email, 'Vai sair', db);
    const { body } = await entrar(email, criado.senha);
    const antes = await request(app).get('/api/plataforma/eu').set('Authorization', `Bearer ${body.token}`);
    expect(antes.status).toBe(200);
    await db('platform_admins').where({ email }).del();
    const res = await request(app)
      .get('/api/plataforma/eu')
      .set('Authorization', `Bearer ${body.token}`);
    expect(res.status).toBe(401);
  });

  it('o usuário do app não grava em platform_admins', async () => {
    const comoApp = await conexaoComoUsuarioDoApp();
    try {
      await expect(
        comoApp('platform_admins').insert({ name: 'x', email: 'x@teste.local', password_hash: 'x' }),
      ).rejects.toThrow(/permission denied/);
      const linhas = await comoApp('platform_admins').where({ email: EMAIL }).select('id');
      expect(linhas).toHaveLength(1);
    } finally {
      await comoApp.destroy();
    }
  });
});
