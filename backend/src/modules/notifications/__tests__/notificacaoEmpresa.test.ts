/**
 * Etapa 2c1: a notificação nasce na empresa certa também fora de uma
 * requisição (alerta diário), e o push só vai para os aparelhos da empresa.
 */
jest.mock('web-push', () => ({
  setVapidDetails: jest.fn(),
  sendNotification: jest.fn().mockResolvedValue({}),
}));

import webpush from 'web-push';
import db from '../../../config/database';
import { notificationsService } from '../notifications.service';
import { pushService } from '../push.service';
import { criarEmpresaDeTeste, apagarEmpresaDeTeste } from '../../../__tests__/helpers/empresaDeTeste';

type Empresa = Awaited<ReturnType<typeof criarEmpresaDeTeste>>;

describe('notificação e push por empresa', () => {
  let A: Empresa;
  let B: Empresa;

  beforeAll(async () => {
    A = await criarEmpresaDeTeste('Empresa A do push');
    B = await criarEmpresaDeTeste('Empresa B do push');
  });

  afterAll(async () => {
    await apagarEmpresaDeTeste(A.companyId);
    await apagarEmpresaDeTeste(B.companyId);
  });

  it('fora de requisição, grava na empresa informada', async () => {
    const n = await notificationsService.createNotification({
      company_id: A.companyId,
      title: 't',
      message: 'm',
    });
    const linha = await db('notifications').where('id', n.id).first();
    expect(linha.company_id).toBe(A.companyId);
  });

  it('fora de requisição e sem empresa, falha', async () => {
    await expect(notificationsService.createNotification({ title: 't', message: 'm' })).rejects.toThrow(
      'Requisição sem empresa no contexto'
    );
  });

  it('push só para os aparelhos da empresa', async () => {
    const sufixo = Date.now();
    const endpointA = `https://push.exemplo/a-${sufixo}`;
    const endpointB = `https://push.exemplo/b-${sufixo}`;
    await db('push_subscriptions').insert([
      { company_id: A.companyId, endpoint: endpointA, p256dh: 'p', auth: 'a' },
      { company_id: B.companyId, endpoint: endpointB, p256dh: 'p', auth: 'a' },
    ]);
    const enviar = webpush.sendNotification as jest.Mock;
    enviar.mockClear();

    await pushService.sendPushToCompany(A.companyId, { title: 't', message: 'm' });

    const enviados = enviar.mock.calls.map((c) => c[0].endpoint);
    expect(enviados).toContain(endpointA);
    expect(enviados).not.toContain(endpointB);
  });
});
