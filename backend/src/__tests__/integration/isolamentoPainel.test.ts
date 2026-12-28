/**
 * Etapa 2c1: cada empresa vê só os próprios números no painel e nos preços
 * praticados. E um erro de empresa no contexto não vira painel zerado sem
 * aviso: as funções do painel pegam o próprio erro e devolvem zeros.
 */
import request from 'supertest';
import app from '../../app';
import db from '../../config/database';
import { dashboardService } from '../../modules/dashboard/dashboard.service';
import { criarEmpresaDeTeste, apagarEmpresaDeTeste } from '../helpers/empresaDeTeste';

type Empresa = Awaited<ReturnType<typeof criarEmpresaDeTeste>>;

describe('isolamento do painel entre empresas', () => {
  let A: Empresa;
  let B: Empresa;
  let modeloA: string;
  let oA: string;
  let osA: string;
  const NOME_CLIENTE_A = 'Cliente do Painel Só de A';
  const DESCRICAO_A = 'Box do Painel Só de A';

  const comoA = (r: request.Test) => r.set('Authorization', `Bearer ${A.token}`);
  const comoB = (r: request.Test) => r.set('Authorization', `Bearer ${B.token}`);

  function semNadaDeA(corpo: unknown) {
    const texto = JSON.stringify(corpo);
    for (const marca of [NOME_CLIENTE_A, DESCRICAO_A, modeloA, oA, osA]) {
      expect(texto).not.toContain(marca);
    }
  }

  beforeAll(async () => {
    A = await criarEmpresaDeTeste('Empresa A do painel');
    B = await criarEmpresaDeTeste('Empresa B do painel');
    const [{ id: clienteA }] = await db('clients')
      .insert({ company_id: A.companyId, name: NOME_CLIENTE_A, phone: '71988880001' })
      .returning('id');
    [{ id: modeloA }] = await db('product_templates')
      .insert({ company_id: A.companyId, name: 'Modelo do Painel A', category: 'BOX' })
      .returning('id');
    [{ id: oA }] = await db('budgets')
      .insert({ company_id: A.companyId, client_id: clienteA, number: 998001, status: 'APROVADO_OS_GERADA', total: 12345 })
      .returning('id');
    await db('budget_items').insert({
      company_id: A.companyId,
      budget_id: oA,
      item_type: 'VIDRO',
      product_id: modeloA,
      description: DESCRICAO_A,
      quantity: 1,
      unit: 'M2',
      unit_price: 12345,
      total_price: 12345,
    });
    [{ id: osA }] = await db('work_orders')
      .insert({
        company_id: A.companyId,
        budget_id: oA,
        number: 998001,
        status: 'CONCLUIDO_AGUARDANDO_PAGAMENTO',
        due_date: new Date(Date.now() - 86_400_000),
      })
      .returning('id');
  });

  afterAll(async () => {
    await apagarEmpresaDeTeste(A.companyId);
    await apagarEmpresaDeTeste(B.companyId);
  });

  it('A vê os próprios números', async () => {
    const resumo = await comoA(request(app).get('/api/dashboard/summary?period=7d'));
    expect(resumo.status).toBe(200);
    expect(resumo.body.revenue).toBe(12345);
    expect(resumo.body.totalOS).toBe(1);

    const frequentes = await comoA(request(app).get('/api/dashboard/frequent-budgets'));
    expect(frequentes.status).toBe(200);
    expect(frequentes.body.map((f: any) => f.template_id)).toContain(modeloA);
  });

  it('B não vê os números de A', async () => {
    const resumo = await comoB(request(app).get('/api/dashboard/summary?period=7d'));
    expect(resumo.status).toBe(200);
    expect(resumo.body.revenue).toBe(0);
    expect(resumo.body.totalOS).toBe(0);

    for (const rota of [
      '/top-products?period=7d',
      '/frequent-budgets',
      '/pending-payments',
      '/pricing-insights',
      '/revenue-chart?period=7d',
    ]) {
      const res = await comoB(request(app).get(`/api/dashboard${rota}`));
      expect(res.status).toBe(200);
      semNadaDeA(res.body);
    }

    const pendentes = await comoB(request(app).get('/api/dashboard/pending-payments'));
    expect(pendentes.body.totalPending).toBe(0);
    const grafico = await comoB(request(app).get('/api/dashboard/revenue-chart?period=7d'));
    expect(grafico.body.reduce((soma: number, p: any) => soma + p.value, 0)).toBe(0);
  });

  it('erro no filtro não vira zero calado', async () => {
    const inicio = new Date(Date.now() - 86_400_000);
    const fim = new Date();
    await expect(dashboardService.getSummary(inicio, fim)).rejects.toThrow('Requisição sem empresa no contexto');
    await expect(dashboardService.getPendingPayments()).rejects.toThrow('Requisição sem empresa no contexto');
    await expect(dashboardService.getFrequentBudgets()).rejects.toThrow('Requisição sem empresa no contexto');
  });
});
