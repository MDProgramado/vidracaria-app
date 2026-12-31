/**
 * Etapa 6: o usuário oculto "Suporte da plataforma" (seção 7.7 do desenho).
 * "Cada empresa tem um usuário oculto [...] criado junto com a empresa (para a
 * empresa modelo, pela migration). Ele tem `is_platform_support = true`, papel
 * ADMIN e nenhuma senha (não entra pelo login normal). Não aparece nas listas
 * de usuários, nas contagens nem nas notificações."
 */
import bcrypt from 'bcrypt';
import type { Express } from 'express';
import request from 'supertest';
import app from '../../../app';
import db from '../../../config/database';
import { TEMPLATE_COMPANY_ID } from '../../../shared/companies';
import { runAsCompany } from '../../../shared/companyContext';
import { avisarSenhaFracaDoAdmin } from '../../../shared/senhaFracaDoAdmin';
import { criarOuTrocarAdmin } from '../../../database/scripts/criarAdminDaPlataforma';
import { apagarEmpresaDeTeste, criarEmpresaDeTeste } from '../../../__tests__/helpers/empresaDeTeste';
import { carregarComoUsuarioDoApp } from '../../../__tests__/helpers/appComoUsuarioDoApp';
import { NOME_DO_SUPORTE, emailDoSuporte, garantirUsuarioDeSuporte } from '../usuarioDeSuporte';

const SUFIXO = Date.now();
const EMAIL_ADMIN = `suporte-painel-${SUFIXO}@teste.local`;

async function usuariosDeSuporte(companyId: string) {
  return db('users').where({ company_id: companyId, is_platform_support: true }).whereNull('deleted_at');
}

describe('usuário oculto de suporte', () => {
  let tokenDoPainel: string;
  let empresa: { companyId: string; userId: string; token: string };
  let idDoSuporte: string;
  const criadas: string[] = [];

  const doPainel = () => ({ Authorization: `Bearer ${tokenDoPainel}` });
  const daEmpresa = () => ({ Authorization: `Bearer ${empresa.token}` });

  beforeAll(async () => {
    const { senha } = await criarOuTrocarAdmin(EMAIL_ADMIN, 'Admin do suporte', db);
    tokenDoPainel = (await request(app).post('/api/plataforma/login').send({ email: EMAIL_ADMIN, password: senha })).body.token;
    empresa = await criarEmpresaDeTeste(`Vidraçaria do suporte ${SUFIXO}`);
    criadas.push(empresa.companyId);
    idDoSuporte = await runAsCompany(empresa.companyId, () => garantirUsuarioDeSuporte(db, empresa.companyId));
  });

  afterAll(async () => {
    for (const id of criadas) await apagarEmpresaDeTeste(id);
    await db('platform_admins').where({ email: EMAIL_ADMIN }).del();
  });

  it('a migration criou o suporte da empresa modelo', async () => {
    const linhas = await usuariosDeSuporte(TEMPLATE_COMPANY_ID);
    expect(linhas).toHaveLength(1);
    expect(linhas[0].role).toBe('ADMIN');
    expect(linhas[0].name).toBe('Suporte da plataforma');
    expect(linhas[0].name).toBe(NOME_DO_SUPORTE);
    expect(linhas[0].email).toBe(emailDoSuporte(TEMPLATE_COMPANY_ID));
  });

  it('o cadastro cria o usuário de suporte junto', async () => {
    const res = await request(app)
      .post('/api/plataforma/empresas')
      .set(doPainel())
      .send({ nome: 'Vidraçaria com suporte', dono: { nome: 'Dono', email: `dono-suporte-${SUFIXO}-1@teste.local` } });
    expect(res.status).toBe(201);
    criadas.push(res.body.empresa.id);
    expect(await usuariosDeSuporte(res.body.empresa.id)).toHaveLength(1);
    const admins = await db('users').where({ company_id: res.body.empresa.id, role: 'ADMIN', is_platform_support: false });
    expect(admins).toHaveLength(1);
  });

  it('garantir não duplica', async () => {
    const outra = await criarEmpresaDeTeste(`Vidraçaria garantir ${SUFIXO}`);
    criadas.push(outra.companyId);
    const garantir = () => runAsCompany(outra.companyId, () => garantirUsuarioDeSuporte(db, outra.companyId));
    const [a, b] = await Promise.all([garantir(), garantir()]);
    const c = await garantir();
    expect(a).toBe(b);
    expect(c).toBe(a);
    expect(await usuariosDeSuporte(outra.companyId)).toHaveLength(1);
    expect(idDoSuporte).not.toBe(a);
  });

  it('o suporte não aparece na lista de usuários', async () => {
    const res = await request(app).get('/api/users').set(daEmpresa());
    expect(res.status).toBe(200);
    const emails = (res.body.data ?? res.body).map((u: { email: string }) => u.email);
    expect(emails).not.toContain(emailDoSuporte(empresa.companyId));
    expect(emails.length).toBeGreaterThan(0);
  });

  it('editar ou apagar o suporte dá 404', async () => {
    const lerPorId = await request(app).get(`/api/users/${idDoSuporte}`).set(daEmpresa());
    expect(lerPorId.status).toBe(404);
    const editar = await request(app).put(`/api/users/${idDoSuporte}`).set(daEmpresa()).send({ name: 'Outro nome' });
    expect(editar.status).toBe(404);
    const apagar = await request(app).delete(`/api/users/${idDoSuporte}`).set(daEmpresa());
    expect(apagar.status).toBe(404);
    const [linha] = await db('users').where({ id: idDoSuporte });
    expect(linha.name).toBe(NOME_DO_SUPORTE);
    expect(linha.deleted_at).toBeNull();
  });

  it('o painel não conta o suporte', async () => {
    await db('users').where({ id: idDoSuporte }).update({ last_login_at: new Date('2030-01-01T00:00:00Z') });
    const res = await request(app).get('/api/plataforma/empresas').set(doPainel());
    expect(res.status).toBe(200);
    const doTeste = res.body.find((e: { id: string }) => e.id === empresa.companyId);
    expect(doTeste.usuarios).toBe(1);
    expect(doTeste.ultimoAcesso).toBeNull();
    await db('users').where({ id: idDoSuporte }).update({ last_login_at: null });
  });

  it('o login normal não acha o suporte', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: emailDoSuporte(empresa.companyId), password: 'qualquer-senha' });
    expect(res.status).toBe(401);
    expect(res.body.error).toBe('E-mail ou senha inválidos');
  });

  it('o aviso de senha fraca ignora o suporte', async () => {
    const antes = await avisarSenhaFracaDoAdmin();
    await db('users').where({ id: idDoSuporte }).update({ password_hash: await bcrypt.hash('admin123', 4) });
    try {
      expect(await avisarSenhaFracaDoAdmin()).toBe(antes);
    } finally {
      await db('users').where({ id: idDoSuporte }).update({ password_hash: '!' });
    }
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

    it('a lista de usuários não traz o suporte', async () => {
      const res = await request(appDoUsuario).get('/api/users').set(daEmpresa());
      expect(res.status).toBe(200);
      const emails = (res.body.data ?? res.body).map((u: { email: string }) => u.email);
      expect(emails).not.toContain(emailDoSuporte(empresa.companyId));
    });

    it('o cadastro pelo painel cria o suporte', async () => {
      const res = await request(appDoUsuario)
        .post('/api/plataforma/empresas')
        .set(doPainel())
        .send({ nome: 'Vidraçaria com suporte e trava', dono: { nome: 'Dono', email: `dono-suporte-${SUFIXO}-2@teste.local` } });
      expect(res.status).toBe(201);
      criadas.push(res.body.empresa.id);
      expect(await usuariosDeSuporte(res.body.empresa.id)).toHaveLength(1);
    });
  });
});
