/**
 * Etapa 2c2: os pedidos de LGPD ficam na empresa do cliente (seções 7.5 e 9
 * do desenho). B não vê nem resolve os pedidos de A, e o pedido público,
 * feito sem login, nasce na empresa do próprio cliente.
 */
import crypto from 'node:crypto';
import request from 'supertest';
import app from '../../app';
import db from '../../config/database';
import { criarEmpresaDeTeste, apagarEmpresaDeTeste } from '../helpers/empresaDeTeste';
import { TEMPLATE_COMPANY_ID } from '../../shared/companies';

type Empresa = Awaited<ReturnType<typeof criarEmpresaDeTeste>>;

describe('isolamento da LGPD entre empresas', () => {
  let A: Empresa;
  let B: Empresa;
  let cA: string;
  let rA: string;
  const telefone = `71${crypto.randomInt(10_000_000, 99_999_999)}`;

  const comoA = (r: request.Test) => r.set('Authorization', `Bearer ${A.token}`);
  const comoB = (r: request.Test) => r.set('Authorization', `Bearer ${B.token}`);

  beforeAll(async () => {
    A = await criarEmpresaDeTeste('Empresa A da LGPD');
    B = await criarEmpresaDeTeste('Empresa B da LGPD');
    [{ id: cA }] = await db('clients')
      .insert({ company_id: A.companyId, name: 'Cliente LGPD A', phone: telefone })
      .returning('id');
    await db('contacts').insert({ company_id: A.companyId, client_id: cA, name: 'Contato da A', phone: '71999990000' });
    [{ id: rA }] = await db('gdpr_requests')
      .insert({ company_id: A.companyId, client_id: cA, status: 'PENDING' })
      .returning('id');
  });

  afterAll(async () => {
    // Se algo nascer na empresa errada, não fica sobrando no banco.
    const pedidos = await db('gdpr_requests').where('client_id', cA).pluck('id');
    await db('audit_logs').whereIn('entity_id', [cA, ...pedidos]).del();
    await db('gdpr_requests').where('client_id', cA).del();
    await apagarEmpresaDeTeste(A.companyId);
    await apagarEmpresaDeTeste(B.companyId);
  });

  it('B não vê nem resolve os pedidos de A', async () => {
    const lista = await comoB(request(app).get('/api/gdpr/requests'));
    expect(lista.status).toBe(200);
    expect(lista.body.map((p: { id: string }) => p.id)).not.toContain(rA);

    expect((await comoB(request(app).post(`/api/gdpr/process/${rA}`))).status).toBe(404);
    expect((await comoB(request(app).post(`/api/gdpr/process-deletion/${rA}`))).status).toBe(404);
    expect((await comoB(request(app).post(`/api/gdpr/reject/${rA}`).send({ reason: 'teste' }))).status).toBe(404);

    const pedido = await db('gdpr_requests').where('id', rA).first();
    expect(pedido.status).toBe('PENDING');
    const cliente = await db('clients').where('id', cA).first();
    expect(cliente.name).toBe('Cliente LGPD A');
    expect(cliente.phone).toBe(telefone);
    const auditoria = await db('audit_logs').whereIn('entity_id', [cA, rA]);
    expect(auditoria).toEqual([]);
  });

  // Etapa 4: o pedido público é pelo link da empresa, não pelo id do cliente.
  it('pedido público nasce na empresa do link', async () => {
    const nome = `Pedido LGPD ${crypto.randomUUID()}`;
    const res = await request(app).post(`/api/gdpr/empresas/${A.companyId}/pedidos`).send({ nome, telefone });
    expect(res.status).toBe(201);

    const linha = await db('gdpr_requests').where('contact_name', nome).first();
    expect(linha.company_id).toBe(A.companyId);
    expect(linha.company_id).not.toBe(TEMPLATE_COMPANY_ID);

    const deA = await comoA(request(app).get('/api/gdpr/requests'));
    expect(deA.body.map((p: { id: string }) => p.id)).toContain(linha.id);
    const deB = await comoB(request(app).get('/api/gdpr/requests'));
    expect(deB.body.map((p: { id: string }) => p.id)).not.toContain(linha.id);
  });

  it('A resolve o próprio pedido e a auditoria fica em A', async () => {
    const res = await comoA(request(app).post(`/api/gdpr/process/${rA}`));
    expect(res.status).toBe(200);

    const cliente = await db('clients').where('id', cA).first();
    expect(cliente.name).toBe('Cliente Anonimizado');
    const auditoria = await db('audit_logs')
      .where({ entity_id: cA, action: 'GDPR_DELETION_PROCESSED' })
      .first();
    expect(auditoria.company_id).toBe(A.companyId);
    const pedido = await db('gdpr_requests').where('id', rA).first();
    expect(pedido.processed_by).toBe(A.userId);
  });

  it('rejeitar grava auditoria em A', async () => {
    const [{ id: rA2 }] = await db('gdpr_requests')
      .insert({ company_id: A.companyId, client_id: cA, status: 'PENDING' })
      .returning('id');

    const res = await comoA(request(app).post(`/api/gdpr/reject/${rA2}`).send({ reason: 'teste' }));
    expect(res.status).toBe(200);

    const auditoria = await db('audit_logs')
      .where({ entity_id: rA2, action: 'GDPR_DELETION_REJECTED' })
      .first();
    expect(auditoria.company_id).toBe(A.companyId);
  });
});
