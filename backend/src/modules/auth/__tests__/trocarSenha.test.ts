/**
 * Etapa 5: "A senha temporária aparece uma vez só para o Maicon, e o usuário é
 * obrigado a trocá-la no primeiro login." (seção 7.6 do desenho)
 */
import crypto from 'crypto';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import type { Express } from 'express';
import request from 'supertest';
import app from '../../../app';
import db from '../../../config/database';
import { apagarEmpresaDeTeste, criarEmpresaDeTeste } from '../../../__tests__/helpers/empresaDeTeste';
import { carregarComoUsuarioDoApp } from '../../../__tests__/helpers/appComoUsuarioDoApp';

/** Um usuário com a senha temporária ligada, e a senha (gerada só para o teste). */
async function usuarioComSenhaTemporaria(nome: string) {
  const empresa = await criarEmpresaDeTeste(nome);
  const senha = crypto.randomBytes(9).toString('base64url');
  const email = `troca-${crypto.randomUUID()}@teste.local`;
  await db('users')
    .where({ id: empresa.userId })
    .update({ email, password_hash: await bcrypt.hash(senha, 4), must_change_password: true });
  return { ...empresa, email, senha };
}

async function entrar(aplicacao: Express, email: string, password: string) {
  return request(aplicacao).post('/api/auth/login').send({ email, password });
}

const comToken = (token: string) => ({ Authorization: `Bearer ${token}` });

describe('troca obrigatória da senha temporária', () => {
  const criadas: string[] = [];

  afterAll(async () => {
    for (const id of criadas) await apagarEmpresaDeTeste(id);
  });

  async function novoUsuario(nome: string) {
    const usuario = await usuarioComSenhaTemporaria(nome);
    criadas.push(usuario.companyId);
    return usuario;
  }

  it('com a senha temporária, as rotas da empresa dão 403 TROCAR_SENHA', async () => {
    const { email, senha } = await novoUsuario('Troca de senha 1');
    const login = await entrar(app, email, senha);
    expect(login.status).toBe(200);
    expect(login.body.user.precisaTrocarSenha).toBe(true);
    expect(jwt.decode(login.body.accessToken)).toMatchObject({ trocarSenha: true });

    const clientes = await request(app).get('/api/clients').set(comToken(login.body.accessToken));
    expect(clientes.status).toBe(403);
    expect(clientes.body).toEqual({ error: 'Troque a senha para continuar.', code: 'TROCAR_SENHA' });

    const eu = await request(app).get('/api/auth/me').set(comToken(login.body.accessToken));
    expect(eu.status).toBe(200);
    expect(eu.body.user.precisaTrocarSenha).toBe(true);
  });

  it('trocar a senha libera o acesso', async () => {
    const { email, senha } = await novoUsuario('Troca de senha 2');
    const login = await entrar(app, email, senha);
    const senhaNova = `nova-${crypto.randomBytes(6).toString('base64url')}`;

    const troca = await request(app)
      .post('/api/auth/trocar-senha')
      .set(comToken(login.body.accessToken))
      .send({ senhaAtual: senha, senhaNova });
    expect(troca.status).toBe(200);
    expect(troca.body.user.precisaTrocarSenha).toBe(false);
    expect(troca.headers['set-cookie']?.[0]).toMatch(/^refreshToken=/);
    expect(jwt.decode(troca.body.accessToken)).not.toHaveProperty('trocarSenha');

    const clientes = await request(app).get('/api/clients').set(comToken(troca.body.accessToken));
    expect(clientes.status).toBe(200);

    const loginNovo = await entrar(app, email, senhaNova);
    expect(loginNovo.status).toBe(200);
    expect(loginNovo.body.user.precisaTrocarSenha).toBe(false);
    expect((await entrar(app, email, senha)).status).toBe(401);
  });

  it('o token antigo continua barrado', async () => {
    const { email, senha } = await novoUsuario('Troca de senha 3');
    const login = await entrar(app, email, senha);
    await request(app)
      .post('/api/auth/trocar-senha')
      .set(comToken(login.body.accessToken))
      .send({ senhaAtual: senha, senhaNova: `nova-${crypto.randomBytes(6).toString('base64url')}` })
      .expect(200);

    const clientes = await request(app).get('/api/clients').set(comToken(login.body.accessToken));
    expect(clientes.status).toBe(403);
    expect(clientes.body.code).toBe('TROCAR_SENHA');
  });

  it('a renovação depois da troca vem sem a marca', async () => {
    const { email, senha } = await novoUsuario('Troca de senha 4');
    const login = await entrar(app, email, senha);
    const troca = await request(app)
      .post('/api/auth/trocar-senha')
      .set(comToken(login.body.accessToken))
      .send({ senhaAtual: senha, senhaNova: `nova-${crypto.randomBytes(6).toString('base64url')}` });

    const renovacao = await request(app).post('/api/auth/refresh').set('Cookie', troca.headers['set-cookie']);
    expect(renovacao.status).toBe(200);
    expect(jwt.decode(renovacao.body.accessToken)).not.toHaveProperty('trocarSenha');
  });

  it('a sessão aberta com a senha temporária cai depois da troca', async () => {
    // Quem soube da senha temporária e entrou antes do dono não fica com o acesso.
    const { email, senha } = await novoUsuario('Troca de senha 4b');
    const sessaoDeOutro = await entrar(app, email, senha);
    const login = await entrar(app, email, senha);
    await request(app)
      .post('/api/auth/trocar-senha')
      .set(comToken(login.body.accessToken))
      .send({ senhaAtual: senha, senhaNova: `nova-${crypto.randomBytes(6).toString('base64url')}` })
      .expect(200);

    const renovacao = await request(app).post('/api/auth/refresh').set('Cookie', sessaoDeOutro.headers['set-cookie']);
    expect(renovacao.status).toBe(401);
  });

  it('a renovação antes da troca continua com a marca', async () => {
    const { email, senha } = await novoUsuario('Troca de senha 5');
    const login = await entrar(app, email, senha);
    const renovacao = await request(app).post('/api/auth/refresh').set('Cookie', login.headers['set-cookie']);
    expect(renovacao.status).toBe(200);
    expect(jwt.decode(renovacao.body.accessToken)).toMatchObject({ trocarSenha: true });
  });

  it('senha atual errada dá 400', async () => {
    const { email, senha } = await novoUsuario('Troca de senha 6');
    const login = await entrar(app, email, senha);
    const res = await request(app)
      .post('/api/auth/trocar-senha')
      .set(comToken(login.body.accessToken))
      .send({ senhaAtual: `${senha}x`, senhaNova: 'uma-senha-nova-boa' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Senha atual incorreta');
  });

  it('senha nova curta dá 400', async () => {
    const { email, senha } = await novoUsuario('Troca de senha 7');
    const login = await entrar(app, email, senha);
    const res = await request(app)
      .post('/api/auth/trocar-senha')
      .set(comToken(login.body.accessToken))
      .send({ senhaAtual: senha, senhaNova: 'curta12' });
    expect(res.status).toBe(400);
    expect((await entrar(app, email, senha)).status).toBe(200);
  });

  it('senha nova igual à atual dá 400', async () => {
    const { email, senha } = await novoUsuario('Troca de senha 8');
    const login = await entrar(app, email, senha);
    const res = await request(app)
      .post('/api/auth/trocar-senha')
      .set(comToken(login.body.accessToken))
      .send({ senhaAtual: senha, senhaNova: senha });
    expect(res.status).toBe(400);
    const eu = await request(app).get('/api/auth/me').set(comToken(login.body.accessToken));
    expect(eu.body.user.precisaTrocarSenha).toBe(true);
  });

  it('usuário sem a flag não é barrado', async () => {
    const { companyId, token } = await criarEmpresaDeTeste('Troca de senha sem flag');
    criadas.push(companyId);
    const clientes = await request(app).get('/api/clients').set(comToken(token));
    expect(clientes.status).toBe(200);
  });

  describe('com a trava ligada', () => {
    let appDoUsuario: Express;
    let fechar: () => Promise<void>;

    beforeAll(async () => {
      ({ modulo: appDoUsuario, fechar } = await carregarComoUsuarioDoApp(
        () => require('../../../app').default as Express,
      ));
    });

    afterAll(async () => {
      await fechar();
    });

    it('o login lê a flag e a troca desliga a flag', async () => {
      const { email, senha } = await novoUsuario('Troca de senha com trava');
      const login = await entrar(appDoUsuario, email, senha);
      expect(login.status).toBe(200);
      expect(login.body.user.precisaTrocarSenha).toBe(true);

      const senhaNova = `nova-${crypto.randomBytes(6).toString('base64url')}`;
      const troca = await request(appDoUsuario)
        .post('/api/auth/trocar-senha')
        .set(comToken(login.body.accessToken))
        .send({ senhaAtual: senha, senhaNova });
      expect(troca.status).toBe(200);

      const loginNovo = await entrar(appDoUsuario, email, senhaNova);
      expect(loginNovo.body.user.precisaTrocarSenha).toBe(false);
    });
  });
});
