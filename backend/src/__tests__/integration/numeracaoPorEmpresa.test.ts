/**
 * Etapa 2d1: pela API, cada empresa conta do 1 o código do cliente, o número
 * do orçamento e o número da OS (seção 7.4 do desenho).
 */
import crypto from 'node:crypto';
import request from 'supertest';
import app from '../../app';
import db from '../../config/database';
import { criarEmpresaDeTeste, apagarEmpresaDeTeste } from '../helpers/empresaDeTeste';

type Empresa = Awaited<ReturnType<typeof criarEmpresaDeTeste>>;

const telefone = () => `71${crypto.randomInt(10_000_000, 99_999_999)}`;

describe('numeração por empresa pela API', () => {
  let A: Empresa;
  let B: Empresa;
  const como = (e: Empresa) => (r: request.Test) => r.set('Authorization', `Bearer ${e.token}`);

  beforeAll(async () => {
    A = await criarEmpresaDeTeste('Empresa A da numeração');
    B = await criarEmpresaDeTeste('Empresa B da numeração');
    for (const e of [A, B]) {
      await db('glass_prices').insert({
        company_id: e.companyId,
        name: 'Vidro Temperado 8mm',
        category: 'TEMPERADO',
        thickness_mm: 8,
        cost_price: 60,
        sell_price: 100,
      });
    }
  });

  afterAll(async () => {
    await apagarEmpresaDeTeste(A.companyId);
    await apagarEmpresaDeTeste(B.companyId);
  });

  let telefoneDoPrimeiroDeA: string;

  it('A e B contam do 1 pela API', async () => {
    telefoneDoPrimeiroDeA = telefone();
    const clienteA = await como(A)(request(app).post('/api/clients')).send({ name: 'Cliente 1 da A', phone: telefoneDoPrimeiroDeA, privacy_accepted: true });
    expect(clienteA.status).toBe(201);
    expect(clienteA.body.code).toBe(1);
    const clienteB = await como(B)(request(app).post('/api/clients')).send({ name: 'Cliente 1 da B', phone: telefone(), privacy_accepted: true });
    expect(clienteB.status).toBe(201);
    expect(clienteB.body.code).toBe(1);

    const orcar = (e: Empresa, client_id: string) =>
      como(e)(request(app).post('/api/budgets/parse')).send({ client_id, text: 'janela 100x120 vidro temperado 8mm' });

    const o1A = await orcar(A, clienteA.body.id);
    expect(o1A.status).toBe(200);
    expect(o1A.body.budget.number).toBe(1);
    const o1B = await orcar(B, clienteB.body.id);
    expect(o1B.status).toBe(200);
    expect(o1B.body.budget.number).toBe(1);
    const o2A = await orcar(A, clienteA.body.id);
    expect(o2A.status).toBe(200);
    expect(o2A.body.budget.number).toBe(2);

    for (const [e, orcamento] of [[A, o1A], [B, o1B]] as const) {
      const aprovar = await como(e)(request(app).post(`/api/budgets/${orcamento.body.budget.id}/approve`)).send();
      expect(aprovar.status).toBe(200);
      const os = await db('work_orders').where('budget_id', orcamento.body.budget.id).first();
      expect(os.number).toBe(1);
      expect(os.company_id).toBe(e.companyId);
    }
  });

  it('cliente que falha não gasta o código', async () => {
    const repetido = await como(A)(request(app).post('/api/clients')).send({ name: 'Telefone repetido', phone: telefoneDoPrimeiroDeA, privacy_accepted: true });
    expect([400, 409]).toContain(repetido.status);

    const seguinte = await como(A)(request(app).post('/api/clients')).send({ name: 'Cliente 2 da A', phone: telefone(), privacy_accepted: true });
    expect(seguinte.status).toBe(201);
    expect(seguinte.body.code).toBe(2);
  });
});
