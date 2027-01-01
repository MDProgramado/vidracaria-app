/**
 * Etapa 6: auditoria durante o suporte (seção 7.7 do desenho).
 * "Durante o acesso de suporte, **toda** gravação (POST, PUT, PATCH, DELETE, em
 * qualquer rota) vai para `audit_logs` com a marca de suporte (`support_by`).
 * Fora do suporte, a auditoria continua como hoje."
 */
import type { Express } from 'express';
import request from 'supertest';
import app from '../../../app';
import db from '../../../config/database';
import { criarOuTrocarAdmin } from '../../../database/scripts/criarAdminDaPlataforma';
import { apagarEmpresaDeTeste, criarEmpresaDeTeste } from '../../../__tests__/helpers/empresaDeTeste';
import { carregarComoUsuarioDoApp } from '../../../__tests__/helpers/appComoUsuarioDoApp';
import { EventEmitter } from 'node:events';
import type { Response } from 'express';
import type { AuthRequest } from '../../../middleware/auth';
import { registrarGravacaoDoSuporte } from '../../../middleware/suporte';

const SUFIXO = Date.now();
const EMAIL_ADMIN = `auditoria-suporte-${SUFIXO}@teste.local`;

type Linha = { action: string; entity: string; entity_id: string; support_by: string | null; company_id: string; new_values: unknown };

/** Busca repetida curta: a linha é gravada depois que a resposta termina. */
async function esperarLinha(filtro: (linha: Linha) => boolean, desde: Date): Promise<Linha | undefined> {
  const limite = Date.now() + 2000;
  for (;;) {
    const linhas: Linha[] = await db('audit_logs').where('created_at', '>=', desde);
    const achada = linhas.find(filtro);
    if (achada || Date.now() > limite) return achada;
    await new Promise((r) => setTimeout(r, 50));
  }
}

function valores(linha: Linha): Record<string, unknown> {
  return typeof linha.new_values === 'string' ? JSON.parse(linha.new_values) : (linha.new_values as Record<string, unknown>);
}

describe('auditoria durante o suporte', () => {
  let tokenDoPainel: string;
  let adminId: string;
  let empresa: { companyId: string; userId: string; token: string };
  let tokenDeSuporte: string;
  let telefone = 71950000000 + (SUFIXO % 100000);

  const comToken = (token: string) => ({ Authorization: `Bearer ${token}` });
  const cliente = (nome: string) => ({ name: nome, phone: String(telefone++), privacy_accepted: true });
  const doSuporte = (linha: Linha, action: string, caminho: string) =>
    linha.entity === 'suporte' && linha.action === action && linha.entity_id === caminho && linha.company_id === empresa.companyId;

  async function entrar(aplicacao: Express = app): Promise<string> {
    const res = await request(aplicacao)
      .post(`/api/plataforma/empresas/${empresa.companyId}/suporte`)
      .set(comToken(tokenDoPainel));
    expect(res.status).toBe(201);
    return res.body.accessToken;
  }

  beforeAll(async () => {
    const { senha } = await criarOuTrocarAdmin(EMAIL_ADMIN, 'Admin da auditoria', db);
    tokenDoPainel = (await request(app).post('/api/plataforma/login').send({ email: EMAIL_ADMIN, password: senha })).body.token;
    adminId = (await db('platform_admins').where({ email: EMAIL_ADMIN }).first('id')).id;
    empresa = await criarEmpresaDeTeste(`Vidraçaria da auditoria ${SUFIXO}`);
    tokenDeSuporte = await entrar();
  });

  afterAll(async () => {
    await apagarEmpresaDeTeste(empresa.companyId);
    await db('platform_admins').where({ email: EMAIL_ADMIN }).del();
  });

  it('toda gravação no suporte vai para a auditoria', async () => {
    const desde = new Date(Date.now() - 1000);
    const criado = await request(app).post('/api/clients').set(comToken(tokenDeSuporte)).send(cliente('Cliente do suporte'));
    expect(criado.status).toBe(201);
    const id = criado.body.id;
    expect((await request(app).put(`/api/clients/${id}`).set(comToken(tokenDeSuporte)).send({ name: 'Cliente editado' })).status).toBe(200);
    expect((await request(app).delete(`/api/clients/${id}`).set(comToken(tokenDeSuporte))).status).toBeLessThan(300);

    for (const [action, caminho] of [['POST', '/api/clients'], ['PUT', `/api/clients/${id}`], ['DELETE', `/api/clients/${id}`]]) {
      const linha = await esperarLinha((l) => doSuporte(l, action, caminho), desde);
      expect({ action, achou: Boolean(linha) }).toEqual({ action, achou: true });
      expect(linha!.support_by).toBe(adminId);
    }
  });

  it('gravação que falha também fica registrada', async () => {
    const desde = new Date(Date.now() - 1000);
    const res = await request(app).post('/api/clients').set(comToken(tokenDeSuporte)).send({});
    expect(res.status).toBe(400);
    const linha = await esperarLinha((l) => doSuporte(l, 'POST', '/api/clients') && valores(l).status === 400, desde);
    expect(linha).toBeDefined();
    expect(linha!.support_by).toBe(adminId);
  });

  it('leitura no suporte não grava auditoria', async () => {
    const desde = new Date(Date.now() - 1000);
    expect((await request(app).get('/api/clients?busca=x').set(comToken(tokenDeSuporte))).status).toBe(200);
    const linha = await esperarLinha((l) => l.entity === 'suporte' && l.action === 'GET', desde);
    expect(linha).toBeUndefined();
  });

  it('fora do suporte, nada muda', async () => {
    const desde = new Date();
    const res = await request(app).post('/api/clients').set(comToken(empresa.token)).send(cliente('Cliente do ADMIN'));
    expect(res.status).toBe(201);
    await request(app).put(`/api/clients/${res.body.id}`).set(comToken(empresa.token)).send({ name: 'Cliente do ADMIN editado' });
    const suporte = await esperarLinha((l) => l.entity === 'suporte' && l.company_id === empresa.companyId, desde);
    expect(suporte).toBeUndefined();
    const linhas: Linha[] = await db('audit_logs').where({ company_id: empresa.companyId }).where('created_at', '>=', desde);
    expect(linhas.filter((l) => l.support_by !== null)).toEqual([]);
  });

  it('a auditoria que já existia leva a marca', async () => {
    const [{ id: clienteId }] = await db('clients')
      .insert({ company_id: empresa.companyId, name: 'Cliente do orçamento do suporte', phone: String(telefone++) })
      .returning('id');
    const [{ id: orcamento }] = await db('budgets')
      .insert({ company_id: empresa.companyId, client_id: clienteId, number: 880001, status: 'EM_ELABORACAO', total: 100 })
      .returning('id');
    const [{ id: item }] = await db('budget_items')
      .insert({
        company_id: empresa.companyId,
        budget_id: orcamento,
        item_type: 'VIDRO',
        description: 'Vidro do suporte',
        quantity: 1,
        unit: 'M2',
        unit_price: 100,
        total_price: 100,
      })
      .returning('id');
    const desde = new Date(Date.now() - 1000);
    const res = await request(app).put(`/api/budget-items/${item}`).set(comToken(tokenDeSuporte)).send({ unit_price: 90 });
    expect(res.status).toBe(200);
    const linha = await esperarLinha((l) => l.entity === 'budget_items' && l.entity_id === item, desde);
    expect(linha).toBeDefined();
    expect(linha!.support_by).toBe(adminId);
  });

  it('uma gravação vira uma linha só, também nas rotas montadas depois de /api', async () => {
    const desde = new Date(Date.now() - 1000);
    // /api/schedule passa pelo authenticate do router montado em /api e pelo dele.
    // Corpo vazio: a gravação é recusada (400), e mesmo assim vira uma linha.
    const res = await request(app).post('/api/schedule').set(comToken(tokenDeSuporte)).send({});
    expect(res.status).toBeGreaterThanOrEqual(400);
    await esperarLinha((l) => doSuporte(l, 'POST', '/api/schedule'), desde);
    // Espera um pouco mais: uma segunda linha chegaria logo depois da primeira.
    await new Promise((r) => setTimeout(r, 300));
    const linhas: Linha[] = await db('audit_logs').where('created_at', '>=', desde);
    expect(linhas.filter((l) => doSuporte(l, 'POST', '/api/schedule'))).toHaveLength(1);
  });

  it('a gravação fica registrada mesmo se a conexão cair antes do fim da resposta', async () => {
    const desde = new Date(Date.now() - 1000);
    const { acessoId } = JSON.parse(Buffer.from(tokenDeSuporte.split('.')[1], 'base64url').toString());
    const suporte = await db('users').where({ company_id: empresa.companyId, is_platform_support: true }).first('id');
    const req = {
      method: 'POST',
      originalUrl: '/api/clients/caiu',
      ip: '127.0.0.1',
      user: { userId: suporte.id, role: 'ADMIN', companyId: empresa.companyId, supportBy: adminId, acessoId },
    } as unknown as AuthRequest;
    const res = Object.assign(new EventEmitter(), { statusCode: 201 }) as unknown as Response;
    registrarGravacaoDoSuporte(req, res);
    // Conexão caída: o Node emite 'close' sem 'finish'.
    (res as unknown as EventEmitter).emit('close');
    const linha = await esperarLinha((l) => doSuporte(l, 'POST', '/api/clients/caiu'), desde);
    expect(linha).toBeDefined();
    expect(linha!.support_by).toBe(adminId);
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

    it('a gravação no suporte vai para a auditoria', async () => {
      const token = await entrar(appDoUsuario);
      const desde = new Date(Date.now() - 1000);
      const res = await request(appDoUsuario).post('/api/clients').set(comToken(token)).send(cliente('Cliente do suporte com trava'));
      expect(res.status).toBe(201);
      const linha = await esperarLinha((l) => doSuporte(l, 'POST', '/api/clients'), desde);
      expect(linha).toBeDefined();
      expect(linha!.support_by).toBe(adminId);
    });
  });
});
