/**
 * Etapa 4: o pedido público de exclusão de dados (LGPD) é por empresa
 * (seção 7.5 do desenho). O link leva o id da vidraçaria, o pedido entra só
 * nela, sem cliente ligado, e o ADMIN liga o pedido a um cliente depois.
 * O sistema não procura o cliente em várias empresas.
 */
import crypto from 'node:crypto';
import express, { Express } from 'express';
import request from 'supertest';
import app from '../../../app';
import db from '../../../config/database';
import { criarEmpresaDeTeste, apagarEmpresaDeTeste } from '../../../__tests__/helpers/empresaDeTeste';
import { carregarComoUsuarioDoApp } from '../../../__tests__/helpers/appComoUsuarioDoApp';
import { criarLimiteDoPedidoLgpd } from '../../../middleware/rateLimit';
import * as migracao from '../../../database/migrations/20261231_pedido_lgpd_por_empresa';

type Empresa = Awaited<ReturnType<typeof criarEmpresaDeTeste>>;

const NAO_ACHOU = { error: 'Vidraçaria não encontrada' };

describe('pedido de LGPD por empresa (etapa 4)', () => {
  let A: Empresa;
  let B: Empresa;
  let clienteDeA: string;
  let clienteDeB: string;

  const comoA = (r: request.Test) => r.set('Authorization', `Bearer ${A.token}`);
  const comoB = (r: request.Test) => r.set('Authorization', `Bearer ${B.token}`);

  beforeAll(async () => {
    A = await criarEmpresaDeTeste('Vidraçaria A da LGPD');
    B = await criarEmpresaDeTeste('Vidraçaria B da LGPD');
    [{ id: clienteDeA }] = await db('clients')
      .insert({ company_id: A.companyId, name: 'Ana de A', phone: `71${crypto.randomInt(10_000_000, 99_999_999)}` })
      .returning('id');
    [{ id: clienteDeB }] = await db('clients')
      .insert({ company_id: B.companyId, name: 'Bia de B', phone: `71${crypto.randomInt(10_000_000, 99_999_999)}` })
      .returning('id');
  });

  afterAll(async () => {
    await apagarEmpresaDeTeste(A.companyId);
    await apagarEmpresaDeTeste(B.companyId);
  });

  async function pedirEmA(corpo: Record<string, unknown> = { nome: 'Ana', telefone: '71999990000' }): Promise<string> {
    const antes: string[] = await db('gdpr_requests').where('company_id', A.companyId).pluck('id');
    const res = await request(app).post(`/api/gdpr/empresas/${A.companyId}/pedidos`).send(corpo);
    expect(res.status).toBe(201);
    const depois: string[] = await db('gdpr_requests').where('company_id', A.companyId).pluck('id');
    const novos = depois.filter((id) => !antes.includes(id));
    expect(novos).toHaveLength(1);
    return novos[0];
  }

  it('o pedido pelo link de A entra só em A', async () => {
    const res = await request(app)
      .post(`/api/gdpr/empresas/${A.companyId}/pedidos`)
      .send({ nome: 'Ana', telefone: '71999990000' });
    expect(res.status).toBe(201);
    expect(res.body).toEqual({ ok: true });

    const deA = await comoA(request(app).get('/api/gdpr/requests'));
    expect(deA.status).toBe(200);
    const pedido = deA.body.find((p: { contact_name: string }) => p.contact_name === 'Ana');
    expect(pedido).toMatchObject({ contact_name: 'Ana', contact_phone: '71999990000', client_id: null, status: 'PENDING' });

    const deB = await comoB(request(app).get('/api/gdpr/requests'));
    expect(deB.body.map((p: { id: string }) => p.id)).not.toContain(pedido.id);
  });

  it('empresa errada dá 404 igual', async () => {
    for (const id of ['nao-e-uuid', crypto.randomUUID()]) {
      const nome = await request(app).get(`/api/gdpr/empresas/${id}`);
      expect([id, nome.status, nome.body]).toEqual([id, 404, NAO_ACHOU]);
      const pedido = await request(app)
        .post(`/api/gdpr/empresas/${id}/pedidos`)
        .send({ nome: 'Ana', telefone: '71999990000' });
      expect([id, pedido.status, pedido.body]).toEqual([id, 404, NAO_ACHOU]);
    }
  });

  it('o nome da vidraçaria aparece no link', async () => {
    const res = await request(app).get(`/api/gdpr/empresas/${A.companyId}`);
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ nome: 'Vidraçaria A da LGPD' });
  });

  it('corpo inválido dá 400', async () => {
    const invalidos = [
      { telefone: '71999990000' },
      { nome: 'Ana' },
      { nome: 'Ana', email: 'nao-e-email' },
      { nome: 'Ana', telefone: '71999990000', mensagem: 'x'.repeat(1001) },
    ];
    for (const corpo of invalidos) {
      const res = await request(app).post(`/api/gdpr/empresas/${A.companyId}/pedidos`).send(corpo);
      expect([corpo, res.status]).toEqual([corpo, 400]);
    }
  });

  it('ligar o pedido a um cliente', async () => {
    const pedido = await pedirEmA({ nome: 'Ana para ligar', email: 'ana@exemplo.com.br', mensagem: 'Quero apagar meus dados.' });

    const antesDeLigar = await comoA(request(app).post(`/api/gdpr/process/${pedido}`));
    expect(antesDeLigar.status).toBe(400);
    expect(antesDeLigar.body).toEqual({ error: 'Ligue o pedido a um cliente antes de processar.' });

    const comClienteDeB = await comoA(request(app).post(`/api/gdpr/requests/${pedido}/vincular`).send({ client_id: clienteDeB }));
    expect(comClienteDeB.status).toBe(404);

    const deOutraEmpresa = await comoB(request(app).post(`/api/gdpr/requests/${pedido}/vincular`).send({ client_id: clienteDeB }));
    expect(deOutraEmpresa.status).toBe(404);

    const ligou = await comoA(request(app).post(`/api/gdpr/requests/${pedido}/vincular`).send({ client_id: clienteDeA }));
    expect(ligou.status).toBe(200);
    expect((await db('gdpr_requests').where('id', pedido).first()).client_id).toBe(clienteDeA);

    const deNovo = await comoA(request(app).post(`/api/gdpr/requests/${pedido}/vincular`).send({ client_id: clienteDeA }));
    expect(deNovo.status).toBe(409);

    const processou = await comoA(request(app).post(`/api/gdpr/process/${pedido}`));
    expect(processou.status).toBe(200);
    expect((await db('clients').where('id', clienteDeA).first()).name).toBe('Cliente Anonimizado');
    const processado = await db('gdpr_requests').where('id', pedido).first();
    expect(processado.status).toBe('PROCESSED');
    // Quem pediu a exclusão também sai do próprio pedido.
    expect(processado).toMatchObject({ contact_name: null, contact_phone: null, contact_email: null, message: null });
  });

  it('recusar funciona sem cliente', async () => {
    const pedido = await pedirEmA({ nome: 'Ana para recusar', telefone: '71999990001' });
    const res = await comoA(request(app).post(`/api/gdpr/reject/${pedido}`).send({ reason: 'Pedido em duplicidade' }));
    expect(res.status).toBe(200);
    expect((await db('gdpr_requests').where('id', pedido).first()).status).toBe('REJECTED');
  });

  it('a rota antiga saiu', async () => {
    const antes = await db('gdpr_requests').where('client_id', clienteDeA).count({ n: '*' });
    // Sem login, um caminho /api que não existe dá 401 (o roteador de imagens,
    // montado em /api, pede login antes do 404). O que importa: nada é gravado.
    const semLogin = await request(app).post('/api/gdpr/request-deletion').send({ clientId: clienteDeA });
    expect(semLogin.status).not.toBe(201);
    const comLogin = await comoA(request(app).post('/api/gdpr/request-deletion').send({ clientId: clienteDeA }));
    expect(comLogin.status).toBe(404);
    const depois = await db('gdpr_requests').where('client_id', clienteDeA).count({ n: '*' });
    expect(depois).toEqual(antes);
  });

  it('a função que procurava em todas as empresas saiu', async () => {
    const existe = async (conn: typeof db) =>
      (await conn.raw(`select to_regprocedure('app_empresa_do_cliente(uuid)') is not null as existe`)).rows[0].existe;
    expect(await existe(db)).toBe(false);

    await db
      .transaction(async (trx) => {
        // O down apaga os pedidos sem cliente, por isso roda numa transação desfeita no fim.
        await migracao.down(trx);
        expect(await existe(trx as unknown as typeof db)).toBe(true);
        const coluna = await trx('information_schema.columns')
          .where({ table_name: 'gdpr_requests', column_name: 'client_id' })
          .first('is_nullable');
        expect(coluna.is_nullable).toBe('NO');
        await migracao.up(trx);
        expect(await existe(trx as unknown as typeof db)).toBe(false);
        throw new Error('desfazer');
      })
      .catch((err) => {
        if (err.message !== 'desfazer') throw err;
      });
  });

  it('o limite barra o sexto pedido', async () => {
    const mini: Express = express();
    mini.post('/pedido', criarLimiteDoPedidoLgpd({ pular: () => false }), (_req, res) => {
      res.status(201).json({ ok: true });
    });
    const status: number[] = [];
    for (let i = 0; i < 6; i++) {
      status.push((await request(mini).post('/pedido')).status);
    }
    expect(status).toEqual([201, 201, 201, 201, 201, 429]);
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

    it('com a trava ligada, o pedido grava', async () => {
      const nome = await request(appDoUsuario).get(`/api/gdpr/empresas/${A.companyId}`);
      expect(nome.body).toEqual({ nome: 'Vidraçaria A da LGPD' });

      const res = await request(appDoUsuario)
        .post(`/api/gdpr/empresas/${A.companyId}/pedidos`)
        .send({ nome: 'Ana com trava', telefone: '71999990002' });
      expect(res.status).toBe(201);
      const linha = await db('gdpr_requests').where({ contact_name: 'Ana com trava' }).first();
      expect(linha.company_id).toBe(A.companyId);
    });
  });
});
