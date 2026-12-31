/**
 * Etapa 5: a lista de empresas do painel e o bloqueio (seção 7.6 do desenho).
 * "Lista de empresas: nome, CNPJ, status, número de usuários, orçamentos e OS,
 * data do último acesso." "Bloquear e desbloquear: com motivo."
 */
import bcrypt from 'bcrypt';
import crypto from 'node:crypto';
import type { Express } from 'express';
import request from 'supertest';
import app from '../../../app';
import db from '../../../config/database';
import { TEMPLATE_COMPANY_ID } from '../../../shared/companies';
import { criarOuTrocarAdmin } from '../../../database/scripts/criarAdminDaPlataforma';
import { apagarEmpresaDeTeste, criarEmpresaDeTeste } from '../../../__tests__/helpers/empresaDeTeste';
import { carregarComoUsuarioDoApp } from '../../../__tests__/helpers/appComoUsuarioDoApp';

type Empresa = Awaited<ReturnType<typeof criarEmpresaDeTeste>>;
type Linha = { id: string; nome: string; status: string; motivoDoBloqueio: string | null; usuarios: number; orcamentos: number; ordensDeServico: number; ultimoAcesso: string | null };

const EMAIL_ADMIN = `empresas-${Date.now()}@teste.local`;
const SENHA_DO_USUARIO = 'senha-do-usuario-de-a';
const SUSPENSO = { error: 'Acesso suspenso. Fale com o suporte.' };

describe('empresas no painel da plataforma', () => {
  let token: string;
  let A: Empresa;
  let B: Empresa;
  let emailDoUsuarioDeA: string;

  const comPlataforma = () => ({ Authorization: `Bearer ${token}` });

  async function linhaDe(companyId: string, aplicacao: Express = app): Promise<Linha | undefined> {
    const res = await request(aplicacao).get('/api/plataforma/empresas').set(comPlataforma());
    expect(res.status).toBe(200);
    return (res.body as Linha[]).find((e) => e.id === companyId);
  }

  beforeAll(async () => {
    const { senha } = await criarOuTrocarAdmin(EMAIL_ADMIN, 'Admin das empresas', db);
    token = (await request(app).post('/api/plataforma/login').send({ email: EMAIL_ADMIN, password: senha })).body.token;
    A = await criarEmpresaDeTeste('Vidraçaria A do painel');
    B = await criarEmpresaDeTeste('Vidraçaria B do painel');

    emailDoUsuarioDeA = `usuario-${crypto.randomUUID()}@teste.local`;
    await db('users').insert({
      name: 'Vendedor de A',
      email: emailDoUsuarioDeA,
      password_hash: await bcrypt.hash(SENHA_DO_USUARIO, 4),
      role: 'VENDEDOR',
      company_id: A.companyId,
    });
    const [cliente] = await db('clients')
      .insert({ name: 'Cliente de A', phone: `7199${Date.now().toString().slice(-7)}`, company_id: A.companyId })
      .returning('id');
    await db('budgets').insert([
      { company_id: A.companyId, client_id: cliente.id, number: 1, status: 'EM_ELABORACAO', total: 10, subtotal: 10 },
      { company_id: A.companyId, client_id: cliente.id, number: 2, status: 'EM_ELABORACAO', total: 10, subtotal: 10 },
    ]);
  });

  afterAll(async () => {
    await db('platform_admins').where({ email: EMAIL_ADMIN }).del();
    await apagarEmpresaDeTeste(A.companyId);
    await apagarEmpresaDeTeste(B.companyId);
  });

  it('lista as empresas com os totais de cada uma', async () => {
    const linhaDeA = await linhaDe(A.companyId);
    const linhaDeB = await linhaDe(B.companyId);
    expect(linhaDeA).toMatchObject({ nome: 'Vidraçaria A do painel', status: 'ATIVA', usuarios: 2, orcamentos: 2, ordensDeServico: 0 });
    expect(linhaDeB).toMatchObject({ nome: 'Vidraçaria B do painel', usuarios: 1, orcamentos: 0, ordensDeServico: 0, ultimoAcesso: null });
  });

  it('a empresa modelo não aparece na lista', async () => {
    expect(await linhaDe(TEMPLATE_COMPANY_ID)).toBeUndefined();
  });

  it('o último acesso muda quando alguém entra', async () => {
    const login = await request(app).post('/api/auth/login').send({ email: emailDoUsuarioDeA, password: SENHA_DO_USUARIO });
    expect(login.status).toBe(200);
    const linhaDeA = await linhaDe(A.companyId);
    expect(linhaDeA?.ultimoAcesso).not.toBeNull();
    expect(Date.now() - new Date(linhaDeA!.ultimoAcesso!).getTime()).toBeLessThan(60_000);
  });

  it('bloquear com motivo e a sessão aberta recebe 403', async () => {
    const res = await request(app)
      .post(`/api/plataforma/empresas/${A.companyId}/bloquear`)
      .set(comPlataforma())
      .send({ motivo: '  Mensalidade atrasada  ' });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ id: A.companyId, status: 'BLOQUEADA', motivoDoBloqueio: 'Mensalidade atrasada' });

    const sessaoAberta = await request(app).get('/api/clients').set('Authorization', `Bearer ${A.token}`);
    expect(sessaoAberta.status).toBe(403);
    expect(sessaoAberta.body).toMatchObject(SUSPENSO);

    const login = await request(app).post('/api/auth/login').send({ email: emailDoUsuarioDeA, password: SENHA_DO_USUARIO });
    expect(login.status).toBe(403);

    const deB = await request(app).get('/api/clients').set('Authorization', `Bearer ${B.token}`);
    expect(deB.status).toBe(200);
  });

  it('desbloquear devolve o acesso e limpa o motivo', async () => {
    const res = await request(app).post(`/api/plataforma/empresas/${A.companyId}/desbloquear`).set(comPlataforma());
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({ status: 'ATIVA', motivoDoBloqueio: null });
    const sessao = await request(app).get('/api/clients').set('Authorization', `Bearer ${A.token}`);
    expect(sessao.status).toBe(200);
  });

  it('motivo vazio ou curto dá 400', async () => {
    for (const motivo of [undefined, '', '  ', 'ab']) {
      const res = await request(app)
        .post(`/api/plataforma/empresas/${B.companyId}/bloquear`)
        .set(comPlataforma())
        .send({ motivo });
      expect([motivo, res.status]).toEqual([motivo, 400]);
    }
    expect((await linhaDe(B.companyId))?.status).toBe('ATIVA');
  });

  it('a empresa modelo não pode ser bloqueada', async () => {
    const res = await request(app)
      .post(`/api/plataforma/empresas/${TEMPLATE_COMPANY_ID}/bloquear`)
      .set(comPlataforma())
      .send({ motivo: 'Teste do bloqueio' });
    expect(res.status).toBe(400);
    expect(res.body).toEqual({ error: 'A empresa modelo não pode ser bloqueada' });
  });

  it('id torto ou de empresa que não existe dá 404', async () => {
    for (const id of ['nao-e-uuid', crypto.randomUUID()]) {
      const bloquear = await request(app)
        .post(`/api/plataforma/empresas/${id}/bloquear`)
        .set(comPlataforma())
        .send({ motivo: 'Teste do bloqueio' });
      expect([id, bloquear.status, bloquear.body]).toEqual([id, 404, { error: 'Empresa não encontrada' }]);
      const desbloquear = await request(app).post(`/api/plataforma/empresas/${id}/desbloquear`).set(comPlataforma());
      expect([id, desbloquear.status]).toEqual([id, 404]);
    }
  });

  it('token de empresa não abre a lista', async () => {
    const res = await request(app).get('/api/plataforma/empresas').set('Authorization', `Bearer ${A.token}`);
    expect(res.status).toBe(401);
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

    it('os totais saem certos', async () => {
      expect(await linhaDe(A.companyId, appDoUsuario)).toMatchObject({ usuarios: 2, orcamentos: 2, ordensDeServico: 0 });
      expect(await linhaDe(B.companyId, appDoUsuario)).toMatchObject({ usuarios: 1, orcamentos: 0 });
    });

    it('bloquear e desbloquear funcionam', async () => {
      const bloquear = await request(appDoUsuario)
        .post(`/api/plataforma/empresas/${B.companyId}/bloquear`)
        .set(comPlataforma())
        .send({ motivo: 'Teste com a trava' });
      expect(bloquear.status).toBe(200);
      const desbloquear = await request(appDoUsuario)
        .post(`/api/plataforma/empresas/${B.companyId}/desbloquear`)
        .set(comPlataforma());
      expect(desbloquear.status).toBe(200);
    });

    it('o login grava o último acesso', async () => {
      await db('users').where({ email: emailDoUsuarioDeA }).update({ last_login_at: null });
      const login = await request(appDoUsuario).post('/api/auth/login').send({ email: emailDoUsuarioDeA, password: SENHA_DO_USUARIO });
      expect(login.status).toBe(200);
      const usuario = await db('users').where({ email: emailDoUsuarioDeA }).first('last_login_at');
      expect(usuario.last_login_at).not.toBeNull();
    });
  });
});
