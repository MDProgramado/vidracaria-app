/**
 * Etapa 2d2: os jobs rodam na empresa de quem pediu (seções 7.5 e 9 do
 * desenho). O job leva `companyId`; sem ele, falha e fica no log.
 * A fila fica desligada aqui: os processadores são chamados direto.
 */
jest.mock('../../config/queue', () => ({ pdfQueue: null, imageQueue: null }));

import db from '../../config/database';
import { logger } from '../../shared/logger';
import { processarGeracaoDeImagem } from '../../jobs/imageGenerationJob';
import { processarPdf } from '../../jobs/generatePdfJob';
import { criarEmpresaDeTeste, apagarEmpresaDeTeste } from '../helpers/empresaDeTeste';

type Empresa = Awaited<ReturnType<typeof criarEmpresaDeTeste>>;

describe('jobs por empresa', () => {
  let A: Empresa;
  let B: Empresa;
  let orcamentoA: string;
  let itemB: string;

  async function orcamentoComItem(e: Empresa, numero: number) {
    const [{ id: clientId }] = await db('clients')
      .insert({ company_id: e.companyId, name: `Cliente dos jobs ${numero}`, phone: `71933${numero}` })
      .returning('id');
    const [{ id: budgetId }] = await db('budgets')
      .insert({ company_id: e.companyId, client_id: clientId, number: numero, status: 'EM_ELABORACAO', total: 100 })
      .returning('id');
    const [{ id: itemId }] = await db('budget_items')
      .insert({
        company_id: e.companyId, budget_id: budgetId, item_type: 'VIDRO', description: `Vidro dos jobs ${numero}`,
        quantity: 1, unit: 'M2', unit_price: 100, total_price: 100, image_gen_status: 'gerando',
      })
      .returning('id');
    return { budgetId: budgetId as string, itemId: itemId as string };
  }

  const statusDoItemB = async () => (await db('budget_items').where('id', itemB).first()).image_gen_status;

  beforeAll(async () => {
    A = await criarEmpresaDeTeste('Empresa A dos jobs');
    B = await criarEmpresaDeTeste('Empresa B dos jobs');
    ({ budgetId: orcamentoA } = await orcamentoComItem(A, 970001));
    ({ itemId: itemB } = await orcamentoComItem(B, 970002));
  });

  afterAll(async () => {
    await apagarEmpresaDeTeste(A.companyId);
    await apagarEmpresaDeTeste(B.companyId);
  });

  afterEach(() => jest.restoreAllMocks());

  it('job de uma empresa não mexe no item da outra', async () => {
    await expect(processarGeracaoDeImagem({ itemId: itemB, companyId: A.companyId })).rejects.toThrow(/não encontrado/);
    expect(await statusDoItemB()).toBe('gerando');
  });

  it('job sem empresa falha e não mexe em nada', async () => {
    const erro = jest.spyOn(logger, 'error');
    await expect(processarGeracaoDeImagem({ itemId: itemB })).rejects.toThrow('Job sem empresa');
    expect(await statusDoItemB()).toBe('gerando');
    expect(erro.mock.calls.some((c) => String(c[0]).includes('Job sem empresa'))).toBe(true);
  });

  it('o job de imagem roda com os dados da empresa', async () => {
    // Sem foto base, não há o que gerar: o item volta para sem_geracao.
    await expect(processarGeracaoDeImagem({ itemId: itemB, companyId: B.companyId }))
      .resolves.toEqual({ status: 'sem_geracao', itemId: itemB });
    expect(await statusDoItemB()).toBe('sem_geracao');
  });

  it('o PDF de uma empresa não sai com o orçamento da outra', async () => {
    await expect(processarPdf({ budgetId: orcamentoA, companyId: B.companyId })).rejects.toThrow(/Budget not found/);
    await expect(processarPdf({ budgetId: orcamentoA })).rejects.toThrow('Job sem empresa');
    expect((await db('budgets').where('id', orcamentoA).first()).pdf_url).toBeNull();
  });

  it('o PDF da empresa sai com o orçamento dela', async () => {
    await expect(processarPdf({ budgetId: orcamentoA, companyId: A.companyId }))
      .resolves.toMatchObject({ budgetId: orcamentoA });
    expect((await db('budgets').where('id', orcamentoA).first()).pdf_url).toContain(orcamentoA);
  });
});
