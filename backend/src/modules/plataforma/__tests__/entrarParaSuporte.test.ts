/**
 * Etapa 6: entrar no sistema de uma vidraçaria pelo painel (seção 7.7 do desenho).
 * "O sistema emite um token de empresa para esse usuário, com `companyId` da
 * vidraçaria, `supportBy: <id do admin da plataforma>` e validade de 1 hora,
 * sem renovação automática."
 * "Fica gravado em `platform_access_logs`: admin, empresa, início, fim (ao sair
 * ou quando o token vence), IP."
 */
import type { Express } from 'express';
import jwt from 'jsonwebtoken';
import request from 'supertest';
import app from '../../../app';
import db from '../../../config/database';
import { criarOuTrocarAdmin } from '../../../database/scripts/criarAdminDaPlataforma';
import { apagarEmpresaDeTeste, criarEmpresaDeTeste } from '../../../__tests__/helpers/empresaDeTeste';
import { carregarComoUsuarioDoApp } from '../../../__tests__/helpers/appComoUsuarioDoApp';

const SUFIXO = Date.now();
const EMAIL_ADMIN = `entrar-suporte-${SUFIXO}@teste.local`;
const TERMINOU = 'O acesso de suporte terminou.';
const JWT_REFRESH_SECRET = process.env.JWT_REFRESH_SECRET || 'super-refresh-secret-key';

type Empresa = { companyId: string; userId: string; token: string };
type Acesso = { id: string; inicio: string; fim: string | null; emAndamento: boolean };

describe('entrar para suporte', () => {
  let tokenDoPainel: string;
  let adminId: string;
  let empresa: Empresa;
  const criadas: string[] = [];

  const doPainel = () => ({ Authorization: `Bearer ${tokenDoPainel}` });
  const comToken = (token: string) => ({ Authorization: `Bearer ${token}` });
  const entrar = (companyId: string, aplicacao: Express = app) =>
    request(aplicacao).post(`/api/plataforma/empresas/${companyId}/suporte`).set(doPainel());

  async function novaEmpresa(nome: string): Promise<Empresa> {
    const nova = await criarEmpresaDeTeste(`${nome} ${SUFIXO}`);
    criadas.push(nova.companyId);
    return nova;
  }

  beforeAll(async () => {
    const { senha } = await criarOuTrocarAdmin(EMAIL_ADMIN, 'Admin que entra', db);
    tokenDoPainel = (await request(app).post('/api/plataforma/login').send({ email: EMAIL_ADMIN, password: senha })).body.token;
    adminId = (await db('platform_admins').where({ email: EMAIL_ADMIN }).first('id')).id;
    empresa = await novaEmpresa('Vidraçaria do acesso');
  });

  afterAll(async () => {
    for (const id of criadas) await apagarEmpresaDeTeste(id);
    await db('platform_admins').where({ email: EMAIL_ADMIN }).del();
  });

  it('entrar devolve um token de suporte de 1 hora', async () => {
    const res = await entrar(empresa.companyId);
    expect(res.status).toBe(201);
    expect(res.headers['set-cookie']).toBeUndefined();
    const decodificado = jwt.decode(res.body.accessToken) as Record<string, unknown> & { exp: number; iat: number };
    expect(decodificado.supportBy).toBe(adminId);
    expect(decodificado.companyId).toBe(empresa.companyId);
    expect(decodificado.role).toBe('ADMIN');
    expect(typeof decodificado.acessoId).toBe('string');
    expect(decodificado.exp - decodificado.iat).toBe(3600);
    expect(res.body.user.suporte).toBe(true);
    expect(res.body.user.name).toBe('Suporte da plataforma');
    expect(new Date(res.body.expiraEm).getTime()).toBeGreaterThan(Date.now() + 59 * 60 * 1000);
  });

  it('o acesso fica registrado', async () => {
    const res = await entrar(empresa.companyId);
    const { acessoId } = jwt.decode(res.body.accessToken) as { acessoId: string };
    const linha = await db('platform_access_logs').where({ id: acessoId }).first();
    expect(linha.admin_id).toBe(adminId);
    expect(linha.company_id).toBe(empresa.companyId);
    expect(linha.ended_at).toBeNull();
    const duracao = new Date(linha.expires_at).getTime() - new Date(linha.started_at).getTime();
    expect(Math.abs(duracao - 3600 * 1000)).toBeLessThan(5000);
    expect(linha.ip).toBeTruthy();
  });

  it('o token de suporte abre as rotas da empresa', async () => {
    const { accessToken } = (await entrar(empresa.companyId)).body;
    expect((await request(app).get('/api/clients').set(comToken(accessToken))).status).toBe(200);
    const eu = await request(app).get('/api/auth/me').set(comToken(accessToken));
    expect(eu.status).toBe(200);
    expect(eu.body.user.suporte).toBe(true);
    expect(eu.body.user.name).toBe('Suporte da plataforma');
  });

  it('o /me de um usuário comum não tem a marca de suporte', async () => {
    const eu = await request(app).get('/api/auth/me').set(comToken(empresa.token));
    expect(eu.status).toBe(200);
    expect(eu.body.user.suporte).toBeUndefined();
  });

  it('sair do suporte encerra o token', async () => {
    const { accessToken } = (await entrar(empresa.companyId)).body;
    expect((await request(app).post('/api/suporte/sair').set(comToken(accessToken))).status).toBe(204);
    const depois = await request(app).get('/api/clients').set(comToken(accessToken));
    expect(depois.status).toBe(401);
    expect(depois.body.error).toBe(TERMINOU);
  });

  it('sair sem estar no suporte não faz nada', async () => {
    expect((await request(app).post('/api/suporte/sair').set(comToken(empresa.token))).status).toBe(204);
    expect((await request(app).get('/api/clients').set(comToken(empresa.token))).status).toBe(200);
  });

  it('acesso vencido não abre', async () => {
    const { accessToken } = (await entrar(empresa.companyId)).body;
    const { acessoId } = jwt.decode(accessToken) as { acessoId: string };
    await db('platform_access_logs').where({ id: acessoId }).update({ expires_at: db.raw("now() - interval '1 minute'") });
    const res = await request(app).get('/api/clients').set(comToken(accessToken));
    expect(res.status).toBe(401);
    expect(res.body.error).toBe(TERMINOU);
  });

  it('vidraçaria bloqueada não deixa entrar', async () => {
    const bloqueada = await novaEmpresa('Vidraçaria bloqueada do suporte');
    await db('companies').where({ id: bloqueada.companyId }).update({ status: 'BLOQUEADA', blocked_reason: 'teste' });
    const res = await entrar(bloqueada.companyId);
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'A vidraçaria está bloqueada. Desbloqueie para entrar.' });
    expect(await db('platform_access_logs').where({ company_id: bloqueada.companyId })).toHaveLength(0);
  });

  it('empresa que não existe dá 404', async () => {
    expect((await entrar('00000000-0000-4000-8000-00000000abcd')).status).toBe(404);
    expect((await entrar('nao-e-uuid')).status).toBe(404);
  });

  it('empresa sem o usuário de suporte ganha um na hora', async () => {
    const sem = await novaEmpresa('Vidraçaria sem suporte');
    await db('users').where({ company_id: sem.companyId, is_platform_support: true }).del();
    const [a, b] = await Promise.all([entrar(sem.companyId), entrar(sem.companyId)]);
    expect(a.status).toBe(201);
    expect(b.status).toBe(201);
    const suportes = await db('users').where({ company_id: sem.companyId, is_platform_support: true });
    expect(suportes).toHaveLength(1);
    expect(a.body.user.id).toBe(suportes[0].id);
    expect(b.body.user.id).toBe(suportes[0].id);
  });

  it('token de empresa não entra para suporte', async () => {
    const res = await request(app).post(`/api/plataforma/empresas/${empresa.companyId}/suporte`).set(comToken(empresa.token));
    expect(res.status).toBe(401);
  });

  it('a renovação não aceita um token com a marca de suporte', async () => {
    const falso = jwt.sign(
      { userId: empresa.userId, role: 'ADMIN', companyId: empresa.companyId, supportBy: adminId },
      JWT_REFRESH_SECRET,
      { expiresIn: '1h' },
    );
    const res = await request(app).post('/api/auth/refresh').set('Cookie', `refreshToken=${falso}`);
    expect(res.status).toBe(401);
  });

  it('a vidraçaria vê os acessos dos últimos 30 dias', async () => {
    const outra = await novaEmpresa('Outra vidraçaria do suporte');
    await entrar(outra.companyId);
    const { accessToken } = (await entrar(empresa.companyId)).body;
    await request(app).post('/api/suporte/sair').set(comToken(accessToken));
    const { acessoId: encerrado } = jwt.decode(accessToken) as { acessoId: string };
    const [{ id: antigo }] = await db('platform_access_logs')
      .insert({
        company_id: empresa.companyId,
        admin_id: adminId,
        started_at: db.raw("now() - interval '31 days'"),
        expires_at: db.raw("now() - interval '31 days' + interval '1 hour'"),
      })
      .returning('id');

    const res = await request(app).get('/api/suporte/acessos').set(comToken(empresa.token));
    expect(res.status).toBe(200);
    const acessos: Acesso[] = res.body;
    const ids = acessos.map((a) => a.id);
    expect(ids).toContain(encerrado);
    expect(ids).not.toContain(antigo);
    const daOutra = await db('platform_access_logs').where({ company_id: outra.companyId }).pluck('id');
    for (const id of daOutra) expect(ids).not.toContain(id);

    const linha = acessos.find((a) => a.id === encerrado)!;
    expect(linha.fim).not.toBeNull();
    expect(linha.emAndamento).toBe(false);
    const inicios = acessos.map((a) => new Date(a.inicio).getTime());
    expect(inicios).toEqual([...inicios].sort((x, y) => y - x));
    // Os acessos abertos dos testes de cima continuam em andamento.
    expect(acessos.some((a) => a.emAndamento && a.fim === null)).toBe(true);
  });

  it('o suporte não se inscreve no push', async () => {
    const { accessToken } = (await entrar(empresa.companyId)).body;
    const endpoint = `https://push.exemplo.invalid/${SUFIXO}`;
    const res = await request(app)
      .post('/api/notifications/subscribe')
      .set(comToken(accessToken))
      .send({ endpoint, keys: { p256dh: 'chave', auth: 'segredo' } });
    expect(res.status).toBe(403);
    expect(res.body).toEqual({ error: 'O suporte não recebe notificações.' });
    expect(await db('push_subscriptions').where({ endpoint })).toHaveLength(0);
  });

  describe('com a trava ligada', () => {
    let appDoUsuario: Express;
    let fechar: () => Promise<void>;

    beforeAll(async () => {
      const carregado = await carregarComoUsuarioDoApp(() => require('../../../app').default as Express);
      appDoUsuario = carregado.modulo;
      fechar = carregado.fechar;
    });

    afterAll(async () => {
      await fechar();
    });

    it('entrar e usar o token de suporte funcionam', async () => {
      const res = await entrar(empresa.companyId, appDoUsuario);
      expect(res.status).toBe(201);
      expect((await request(appDoUsuario).get('/api/clients').set(comToken(res.body.accessToken))).status).toBe(200);
      expect((await request(appDoUsuario).get('/api/suporte/acessos').set(comToken(empresa.token))).status).toBe(200);
      expect((await request(appDoUsuario).post('/api/suporte/sair').set(comToken(res.body.accessToken))).status).toBe(204);
      expect((await request(appDoUsuario).get('/api/clients').set(comToken(res.body.accessToken))).status).toBe(401);
    });
  });
});
