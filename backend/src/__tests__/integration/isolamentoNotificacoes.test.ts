/**
 * Etapa 2c1: a empresa B não vê nem marca como lidas as notificações da A
 * (seção 9 do desenho: 404, não 403).
 */
import request from 'supertest';
import app from '../../app';
import db from '../../config/database';
import { criarEmpresaDeTeste, apagarEmpresaDeTeste } from '../helpers/empresaDeTeste';

type Empresa = Awaited<ReturnType<typeof criarEmpresaDeTeste>>;

describe('isolamento de notificações entre empresas', () => {
  let A: Empresa;
  let B: Empresa;
  let nA: string;
  let nB: string;

  const comoB = (r: request.Test) => r.set('Authorization', `Bearer ${B.token}`);

  async function notificacao(companyId: string, title: string) {
    const [{ id }] = await db('notifications')
      .insert({ company_id: companyId, user_id: null, title, message: 'm', type: 'INFO', read: false })
      .returning('id');
    return id as string;
  }

  beforeAll(async () => {
    A = await criarEmpresaDeTeste('Empresa A das notificações');
    B = await criarEmpresaDeTeste('Empresa B das notificações');
    nA = await notificacao(A.companyId, 'Aviso só da A');
    nB = await notificacao(B.companyId, 'Aviso só da B');
  });

  afterAll(async () => {
    await apagarEmpresaDeTeste(A.companyId);
    await apagarEmpresaDeTeste(B.companyId);
  });

  it('B não vê as notificações de A', async () => {
    const res = await comoB(request(app).get('/api/notifications'));
    expect(res.status).toBe(200);
    const ids = res.body.notifications.map((n: any) => n.id);
    expect(ids).toContain(nB);
    expect(ids).not.toContain(nA);
    expect(res.body.unread_count).toBe(1);
  });

  it('B não marca como lida a notificação de A', async () => {
    const uma = await comoB(request(app).put(`/api/notifications/${nA}/read`));
    expect(uma.status).toBe(404);

    const todas = await comoB(request(app).put('/api/notifications/read-all'));
    expect(todas.status).toBe(200);

    const daA = await db('notifications').where('id', nA).first();
    expect(daA.read).toBe(false);
  });
});
