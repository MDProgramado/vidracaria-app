/**
 * Etapa 2c1: a empresa B não vê o financeiro da A (contas a receber, pagas,
 * resumo, visão geral, histórico e relatórios), não registra pagamento nem
 * cobra a OS da A (seção 9 do desenho: 404, não 403).
 */
import ExcelJS from 'exceljs';
import request from 'supertest';
import app from '../../app';
import db from '../../config/database';
import { criarEmpresaDeTeste, apagarEmpresaDeTeste } from '../helpers/empresaDeTeste';

type Empresa = Awaited<ReturnType<typeof criarEmpresaDeTeste>>;

describe('isolamento do financeiro entre empresas', () => {
  let A: Empresa;
  let B: Empresa;
  let clienteA: string;
  let oA: string;
  let osA: string;
  let pA: string;
  const NOME_A = 'Cliente Financeiro Só de A';

  const comoB = (r: request.Test) => r.set('Authorization', `Bearer ${B.token}`);

  function semNadaDeA(corpo: unknown) {
    const texto = JSON.stringify(corpo);
    for (const marca of [NOME_A, clienteA, oA, osA, pA]) {
      expect(texto).not.toContain(marca);
    }
  }

  beforeAll(async () => {
    A = await criarEmpresaDeTeste('Empresa A do financeiro');
    B = await criarEmpresaDeTeste('Empresa B do financeiro');
    [{ id: clienteA }] = await db('clients')
      .insert({ company_id: A.companyId, name: NOME_A, phone: '71977770001' })
      .returning('id');
    [{ id: oA }] = await db('budgets')
      .insert({ company_id: A.companyId, client_id: clienteA, number: 997001, status: 'APROVADO_OS_GERADA', total: 1000 })
      .returning('id');
    const ontem = new Date(Date.now() - 86_400_000);
    [{ id: osA }] = await db('work_orders')
      .insert({
        company_id: A.companyId,
        budget_id: oA,
        number: 997001,
        status: 'CONCLUIDO_AGUARDANDO_PAGAMENTO',
        due_date: ontem,
        scheduled_for: ontem,
      })
      .returning('id');
    [{ id: pA }] = await db('payments')
      .insert({
        company_id: A.companyId,
        order_id: osA,
        amount: 100,
        payment_type: 'ENTRADA',
        method: 'PIX',
        paid_at: new Date(),
      })
      .returning('id');
  });

  afterAll(async () => {
    await apagarEmpresaDeTeste(A.companyId);
    await apagarEmpresaDeTeste(B.companyId);
  });

  it('B não vê o financeiro de A', async () => {
    for (const rota of ['/receivable', '/paid', '/overview', '/history']) {
      const res = await comoB(request(app).get(`/api/finance${rota}`));
      expect(res.status).toBe(200);
      semNadaDeA(res.body);
    }
    const resumo = await comoB(request(app).get('/api/finance/receivable/summary'));
    expect(resumo.status).toBe(200);
    expect(resumo.body).toEqual({ total_open: 0, total_overdue: 0, total_upcoming: 0 });
  });

  it('B não registra pagamento nem cobra a OS de A', async () => {
    const pagar = await comoB(request(app).post('/api/finance/payments')).send({
      order_id: osA,
      amount: 50,
      payment_type: 'SALDO',
      method: 'PIX',
    });
    expect(pagar.status).toBe(404);

    const cobrar = await comoB(request(app).post(`/api/finance/send-bill/${osA}`));
    expect(cobrar.status).toBe(404);

    const pagamentos = await db('payments').where('order_id', osA);
    expect(pagamentos.map((p: any) => p.id)).toEqual([pA]);
  });

  it('relatórios de B não trazem A', async () => {
    const excel = await comoB(request(app).post('/api/finance/report/excel'))
      .send({})
      .buffer(true)
      .parse((res, callback) => {
        const partes: Buffer[] = [];
        res.on('data', (parte: Buffer) => partes.push(parte));
        res.on('end', () => callback(null, Buffer.concat(partes)));
      });
    expect(excel.status).toBe(200);
    const planilha = new ExcelJS.Workbook();
    await planilha.xlsx.load(excel.body);
    const textos: string[] = [];
    planilha.eachSheet((aba) => aba.eachRow((linha) => textos.push(JSON.stringify(linha.values))));
    expect(textos.join('\n')).not.toContain(NOME_A);

    const pdf = await comoB(request(app).post('/api/finance/report/pdf')).send({});
    expect(pdf.status).toBe(200);
  });
});
