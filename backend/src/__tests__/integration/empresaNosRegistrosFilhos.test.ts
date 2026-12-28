/**
 * Etapa 2b: clientes e orçamentos já leem OS, pagamentos e agenda filtrando
 * pela empresa (apagar cliente com OS aberta dá 409; apagar orçamento leva
 * a OS junto). Então esses registros precisam nascer na empresa certa,
 * herdando a empresa do registro pai: OS do orçamento, pagamento da OS,
 * evento da OS ou do orçamento. Sem isso, nasceriam na empresa modelo.
 */
import request from 'supertest';
import app from '../../app';
import db from '../../config/database';
import { criarEmpresaDeTeste, apagarEmpresaDeTeste } from '../helpers/empresaDeTeste';

type Empresa = Awaited<ReturnType<typeof criarEmpresaDeTeste>>;

describe('OS, pagamento e agenda nascem na empresa do registro pai', () => {
  let B: Empresa;
  let clienteB: string;
  let orcamentoB: string;
  let orcamentoMedicaoB: string;
  let osB: string;

  const comoB = (r: request.Test) => r.set('Authorization', `Bearer ${B.token}`);

  beforeAll(async () => {
    B = await criarEmpresaDeTeste('Empresa B dos registros filhos');
    [{ id: clienteB }] = await db('clients')
      .insert({ company_id: B.companyId, name: 'Cliente dos Filhos B', phone: '71944440001' })
      .returning('id');
    [{ id: orcamentoB }] = await db('budgets')
      .insert({
        company_id: B.companyId,
        client_id: clienteB,
        number: 993001,
        status: 'ENVIADO_AGUARDANDO_APROVACAO',
        total: 1000,
      })
      .returning('id');
    await db('budget_items').insert({
      company_id: B.companyId,
      budget_id: orcamentoB,
      item_type: 'VIDRO',
      description: 'Vidro do orçamento B',
      quantity: 1,
      unit: 'M2',
      unit_price: 1000,
      total_price: 1000,
    });
    [{ id: orcamentoMedicaoB }] = await db('budgets')
      .insert({
        company_id: B.companyId,
        client_id: clienteB,
        number: 993002,
        status: 'AGUARDANDO_MEDICAO',
        total: 0,
      })
      .returning('id');
  });

  afterAll(async () => {
    await apagarEmpresaDeTeste(B.companyId);
  });

  it('a OS do orçamento aprovado de B nasce na empresa B', async () => {
    const res = await comoB(request(app).post(`/api/budgets/${orcamentoB}/approve`)).send({});
    expect(res.status).toBe(200);
    osB = res.body.order_id;
    const os = await db('work_orders').where('id', osB).first();
    expect(os.company_id).toBe(B.companyId);
  });

  it('B não apaga o cliente com OS aberta (409)', async () => {
    const res = await comoB(request(app).delete(`/api/clients/${clienteB}`));
    expect(res.status).toBe(409);
  });

  it('o pagamento da OS de B nasce na empresa B', async () => {
    const res = await comoB(request(app).post('/api/finance/payments')).send({
      order_id: osB,
      amount: 100,
      payment_type: 'ENTRADA',
      method: 'PIX',
    });
    expect(res.status).toBeLessThan(300);
    const pagamento = await db('payments').where('order_id', osB).first();
    expect(pagamento.company_id).toBe(B.companyId);
  });

  it('a visita agendada no orçamento de B nasce na empresa B', async () => {
    const inicio = new Date(Date.now() + 86_400_000);
    const fim = new Date(inicio.getTime() + 3_600_000);
    const res = await comoB(request(app).post('/api/schedule')).send({
      event_type: 'VISIT',
      budget_id: orcamentoMedicaoB,
      start_time: inicio.toISOString(),
      end_time: fim.toISOString(),
    });
    expect(res.status).toBeLessThan(300);
    const evento = await db('schedule_events').where('budget_id', orcamentoMedicaoB).first();
    expect(evento.company_id).toBe(B.companyId);
  });
});
