/**
 * Etapa 2d2: o pedido de imagem leva a empresa para a fila, e o status de
 * um PDF de outra empresa dá 404. A fila do Bull é simulada.
 */
jest.mock('../../config/queue', () => ({
  pdfQueue: { getJob: jest.fn() },
  imageQueue: { add: jest.fn(() => Promise.resolve()), getJob: jest.fn(() => Promise.resolve(null)) },
}));

import request from 'supertest';
import app from '../../app';
import db from '../../config/database';
import { pdfQueue, imageQueue } from '../../config/queue';
import { runAsCompany } from '../../shared/companyContext';
import { itemImageService } from '../../modules/budgetImages/itemImage.service';
import { criarEmpresaDeTeste, apagarEmpresaDeTeste } from '../helpers/empresaDeTeste';

type Empresa = Awaited<ReturnType<typeof criarEmpresaDeTeste>>;

describe('fila de jobs por empresa', () => {
  let A: Empresa;
  let B: Empresa;
  let orcamentoA: string;
  let itemB: string;

  beforeAll(async () => {
    A = await criarEmpresaDeTeste('Empresa A da fila');
    B = await criarEmpresaDeTeste('Empresa B da fila');
    const ids: Record<string, { budgetId: string; itemId: string }> = {};
    for (const [nome, e, numero] of [['A', A, 960001], ['B', B, 960002]] as const) {
      const [{ id: clientId }] = await db('clients')
        .insert({ company_id: e.companyId, name: `Cliente da fila ${nome}`, phone: `71944${numero}` })
        .returning('id');
      const [{ id: budgetId }] = await db('budgets')
        .insert({ company_id: e.companyId, client_id: clientId, number: numero, status: 'EM_ELABORACAO', total: 100 })
        .returning('id');
      const [{ id: itemId }] = await db('budget_items')
        .insert({
          company_id: e.companyId, budget_id: budgetId, item_type: 'VIDRO', description: `Vidro da fila ${nome}`,
          quantity: 1, unit: 'M2', unit_price: 100, total_price: 100,
        })
        .returning('id');
      ids[nome] = { budgetId, itemId };
    }
    orcamentoA = ids.A.budgetId;
    itemB = ids.B.itemId;
  });

  afterAll(async () => {
    await apagarEmpresaDeTeste(A.companyId);
    await apagarEmpresaDeTeste(B.companyId);
  });

  it('o pedido de imagem leva a empresa', async () => {
    await runAsCompany(B.companyId, () => itemImageService.attachBasePhoto(itemB, 'foto-base-b.jpg'));
    expect((imageQueue as unknown as { add: jest.Mock }).add).toHaveBeenCalledWith(
      { itemId: itemB, companyId: B.companyId },
      expect.anything(),
    );
  });

  it('um pedido que já falhou na fila não impede o novo pedido', async () => {
    // O id do job é fixo por item e a fila guarda os que falharam (por exemplo,
    // um job antigo, sem empresa): sem tirar o que falhou, o novo nunca entra.
    const fila = imageQueue as unknown as { add: jest.Mock; getJob: jest.Mock };
    const antigo = { isFailed: jest.fn(async () => true), remove: jest.fn(async () => undefined) };
    fila.getJob.mockResolvedValueOnce(antigo);
    fila.add.mockClear();
    await runAsCompany(B.companyId, () => itemImageService.attachBasePhoto(itemB, 'foto-base-b-2.jpg'));
    expect(fila.getJob).toHaveBeenCalledWith(`item-${itemB}`);
    expect(antigo.remove).toHaveBeenCalled();
    expect(fila.add).toHaveBeenCalledWith({ itemId: itemB, companyId: B.companyId }, expect.anything());
    expect(antigo.remove.mock.invocationCallOrder[0]).toBeLessThan(fila.add.mock.invocationCallOrder[0]);
  });

  it('status do PDF de outra empresa dá 404', async () => {
    (pdfQueue as unknown as { getJob: jest.Mock }).getJob.mockResolvedValue({
      data: { budgetId: orcamentoA, companyId: A.companyId },
      getState: async () => 'completed',
      returnvalue: { pdfUrl: 'x' },
    });
    const url = `/api/budgets/${orcamentoA}/pdf/status`;
    const deB = await request(app).get(url).query({ jobId: '1' }).set('Authorization', `Bearer ${B.token}`);
    expect(deB.status).toBe(404);
    const deA = await request(app).get(url).query({ jobId: '1' }).set('Authorization', `Bearer ${A.token}`);
    expect(deA.status).toBe(200);
  });
});
