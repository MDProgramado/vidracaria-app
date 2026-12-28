/**
 * Etapa 2b: a empresa B não vê, não edita, não aprova e não apaga os
 * orçamentos da A (seção 9 do desenho: 404, não 403).
 */
import request from 'supertest';
import app from '../../app';
import db from '../../config/database';
import { criarEmpresaDeTeste, apagarEmpresaDeTeste } from '../helpers/empresaDeTeste';

type Empresa = Awaited<ReturnType<typeof criarEmpresaDeTeste>>;

describe('isolamento de orçamentos entre empresas', () => {
  let A: Empresa;
  let B: Empresa;
  let clienteA: string;
  let oA: string;
  let iA: string;
  let oB: string;
  const NOME_CLIENTE_A = 'Cliente do Orçamento Isolado A';

  const comoB = (r: request.Test) => r.set('Authorization', `Bearer ${B.token}`);

  async function orcamento(companyId: string, clientId: string, number: number) {
    const [{ id }] = await db('budgets')
      .insert({ company_id: companyId, client_id: clientId, number, status: 'EM_ELABORACAO', total: 100 })
      .returning('id');
    return id as string;
  }

  beforeAll(async () => {
    A = await criarEmpresaDeTeste('Empresa A dos orçamentos');
    B = await criarEmpresaDeTeste('Empresa B dos orçamentos');
    [{ id: clienteA }] = await db('clients')
      .insert({ company_id: A.companyId, name: NOME_CLIENTE_A, phone: '71911110001' })
      .returning('id');
    const [{ id: clienteB }] = await db('clients')
      .insert({ company_id: B.companyId, name: 'Cliente do Orçamento B', phone: '71911110002' })
      .returning('id');
    oA = await orcamento(A.companyId, clienteA, 990001);
    oB = await orcamento(B.companyId, clienteB, 990002);
    [{ id: iA }] = await db('budget_items')
      .insert({
        company_id: A.companyId,
        budget_id: oA,
        item_type: 'VIDRO',
        description: 'Vidro do orçamento A',
        quantity: 1,
        unit: 'M2',
        unit_price: 100,
        total_price: 100,
      })
      .returning('id');
  });

  afterAll(async () => {
    await apagarEmpresaDeTeste(A.companyId);
    await apagarEmpresaDeTeste(B.companyId);
  });

  async function oAIgual() {
    const atual = await db('budgets').where({ id: oA }).first();
    expect(atual.status).toBe('EM_ELABORACAO');
    expect(atual.deleted_at).toBeNull();
    expect(Number(atual.total)).toBe(100);
  }

  it('lista e busca de B não mostram o orçamento de A', async () => {
    const lista = await comoB(request(app).get('/api/budgets'));
    expect(lista.status).toBe(200);
    expect(lista.body.data.map((o: { id: string }) => o.id)).not.toContain(oA);
    const busca = await comoB(request(app).get('/api/budgets')).query({ search: NOME_CLIENTE_A });
    expect(busca.body.data).toEqual([]);
  });

  it('detalhe, edição, status, exclusão e PDF do orçamento de A: 404', async () => {
    expect((await comoB(request(app).get(`/api/budgets/${oA}`))).status).toBe(404);
    expect((await comoB(request(app).put(`/api/budgets/${oA}`)).send({ obs: 'Invasor', discount_value: 50 })).status).toBe(404);
    expect((await comoB(request(app).put(`/api/budgets/${oA}/status`)).send({ status: 'RECUSADO' })).status).toBe(404);
    expect((await comoB(request(app).delete(`/api/budgets/${oA}`))).status).toBe(404);
    expect((await comoB(request(app).get(`/api/budgets/${oA}/pdf`))).status).toBe(404);
    await oAIgual();
  });

  it('edição do item de A: 404', async () => {
    expect((await comoB(request(app).put(`/api/budgets/items/${iA}`)).send({ unit_price: 1 })).status).toBe(404);
    expect((await comoB(request(app).put(`/api/budget-items/${iA}`)).send({ unit_price: 1 })).status).toBe(404);
    const item = await db('budget_items').where({ id: iA }).first();
    expect(Number(item.unit_price)).toBe(100);
  });

  it('aprovar o orçamento de A: 404 e nenhuma OS', async () => {
    const res = await comoB(request(app).post(`/api/budgets/${oA}/approve`)).send({});
    expect(res.status).toBe(404);
    expect(await db('work_orders').where({ budget_id: oA }).first()).toBeUndefined();
    await oAIgual();
  });

  it('status em lote só muda os de B', async () => {
    const res = await comoB(request(app).post('/api/budgets/batch-status')).send({ ids: [oA, oB], status: 'RECUSADO' });
    expect(res.status).toBe(200);
    expect(res.body.updated).toBe(1);
    expect((await db('budgets').where({ id: oB }).first()).status).toBe('RECUSADO');
    await oAIgual();
  });

  it('criar orçamento para o cliente de A: 404 e nada gravado', async () => {
    const antes = await db('budgets').count('id as n').first();
    const res = await comoB(request(app).post('/api/budgets/parse')).send({
      client_id: clienteA,
      text: 'janela 100x120 vidro temperado 8mm',
    });
    expect(res.status).toBe(404);
    expect(await db('budgets').count('id as n').first()).toEqual(antes);
  });
});
