/**
 * Etapa 2c1: a empresa B não vê, não muda e não gera as OS da A, nem mexe
 * na lista de compras dela (seção 9 do desenho: 404, não 403).
 */
import request from 'supertest';
import app from '../../app';
import db from '../../config/database';
import { criarEmpresaDeTeste, apagarEmpresaDeTeste } from '../helpers/empresaDeTeste';

type Empresa = Awaited<ReturnType<typeof criarEmpresaDeTeste>>;

describe('isolamento de OS entre empresas', () => {
  let A: Empresa;
  let B: Empresa;
  let osA: string;
  let listaA: string;
  let itemA: string;
  let oA2: string;

  const comoB = (r: request.Test) => r.set('Authorization', `Bearer ${B.token}`);

  beforeAll(async () => {
    A = await criarEmpresaDeTeste('Empresa A das OS');
    B = await criarEmpresaDeTeste('Empresa B das OS');
    const [{ id: clienteA }] = await db('clients')
      .insert({ company_id: A.companyId, name: 'Cliente das OS A', phone: '71955550001' })
      .returning('id');
    const [{ id: oA }] = await db('budgets')
      .insert({ company_id: A.companyId, client_id: clienteA, number: 995001, status: 'APROVADO_OS_GERADA', total: 500 })
      .returning('id');
    [{ id: oA2 }] = await db('budgets')
      .insert({ company_id: A.companyId, client_id: clienteA, number: 995002, status: 'ENVIADO_AGUARDANDO_APROVACAO', total: 300 })
      .returning('id');
    [{ id: osA }] = await db('work_orders')
      .insert({ company_id: A.companyId, budget_id: oA, number: 995001, status: 'AGUARDANDO_COMPRA', due_date: '2027-01-10' })
      .returning('id');
    [{ id: listaA }] = await db('purchase_lists')
      .insert({ company_id: A.companyId, order_id: osA })
      .returning('id');
    [{ id: itemA }] = await db('purchase_items')
      .insert({
        company_id: A.companyId,
        list_id: listaA,
        product_type: 'ACESSORIO',
        product_name: 'Puxador da A',
        quantity: 2,
        unit: 'un',
        is_glass: false,
      })
      .returning('id');
  });

  afterAll(async () => {
    await apagarEmpresaDeTeste(A.companyId);
    await apagarEmpresaDeTeste(B.companyId);
  });

  async function osAIgual() {
    const os = await db('work_orders').where('id', osA).first();
    expect(os.status).toBe('AGUARDANDO_COMPRA');
    expect(new Date(os.due_date).toISOString().slice(0, 10)).toBe('2027-01-10');
  }

  it('B não vê as OS de A', async () => {
    const lista = await comoB(request(app).get('/api/orders'));
    expect(lista.status).toBe(200);
    expect(lista.body.map((o: any) => o.id)).not.toContain(osA);

    const kanban = await comoB(request(app).get('/api/orders/kanban'));
    expect(kanban.status).toBe(200);
    const todas = Object.values(kanban.body).flat() as any[];
    expect(todas.map((o) => o.id)).not.toContain(osA);

    const uma = await comoB(request(app).get(`/api/orders/${osA}`));
    expect(uma.status).toBe(404);
  });

  it('B não muda a OS de A', async () => {
    const status = await comoB(request(app).put(`/api/orders/${osA}/status`)).send({ status: 'EM_CORTE_MONTAGEM' });
    expect(status.status).toBe(404);

    const data = await comoB(request(app).put(`/api/orders/${osA}/due-date`)).send({ due_date: '2027-02-20' });
    expect(data.status).toBe(404);

    await osAIgual();
  });

  it('B não mexe na lista de compras de A', async () => {
    const base = `/api/orders/${osA}/purchase-list`;
    expect((await comoB(request(app).get(base))).status).toBe(404);
    expect((await comoB(request(app).post(base))).status).toBe(404);
    expect((await comoB(request(app).put(`${base}/status`)).send({ action: 'purchased' })).status).toBe(404);

    const novoItem = await comoB(request(app).post(`${base}/items`)).send({
      product_type: 'ACESSORIO',
      product_name: 'Invasor',
      quantity: 1,
      unit: 'un',
    });
    expect(novoItem.status).toBe(404);

    const apagar = await comoB(request(app).delete(`${base}/items/${itemA}`));
    expect(apagar.status).toBe(404);

    const itens = await db('purchase_items').where('list_id', listaA);
    expect(itens.map((i: any) => i.id)).toEqual([itemA]);
    const listaDeA = await db('purchase_lists').where('id', listaA).first();
    expect(listaDeA.purchased_at).toBeNull();
    await osAIgual();
  });

  it('B não gera OS do orçamento de A', async () => {
    const res = await comoB(request(app).post('/api/orders')).send({ budgetId: oA2 });
    expect(res.status).toBe(404);
    const os = await db('work_orders').where('budget_id', oA2);
    expect(os).toHaveLength(0);
  });
});
