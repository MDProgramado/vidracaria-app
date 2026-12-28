/**
 * Etapa 2c1: o alerta diário de vencimento roda pelo node-cron, fora de uma
 * requisição. Ele continua funcionando, e o aviso nasce na empresa da OS.
 */
import db from '../../../config/database';
import { runDueDateAlerts } from '../dueDateAlert.service';
import { criarEmpresaDeTeste, apagarEmpresaDeTeste } from '../../../__tests__/helpers/empresaDeTeste';

type Empresa = Awaited<ReturnType<typeof criarEmpresaDeTeste>>;

describe('alerta de vencimento por empresa', () => {
  let A: Empresa;
  const NUMERO_OS = 997101;

  beforeAll(async () => {
    A = await criarEmpresaDeTeste('Empresa A do alerta');
    const [{ id: clienteA }] = await db('clients')
      .insert({ company_id: A.companyId, name: 'Cliente do Alerta A', phone: '71977770101' })
      .returning('id');
    const [{ id: oA }] = await db('budgets')
      .insert({ company_id: A.companyId, client_id: clienteA, number: NUMERO_OS, status: 'APROVADO_OS_GERADA', total: 800 })
      .returning('id');
    await db('work_orders').insert({
      company_id: A.companyId,
      budget_id: oA,
      number: NUMERO_OS,
      status: 'CONCLUIDO_AGUARDANDO_PAGAMENTO',
      due_date: new Date(Date.now() - 86_400_000),
    });
  });

  afterAll(async () => {
    await apagarEmpresaDeTeste(A.companyId);
  });

  const avisosDaOS = () =>
    db('notifications').where('message', 'like', `%OS #${NUMERO_OS}%`).where('title', 'like', '%Atrasada%');

  it('alerta roda fora de requisição e avisa na empresa da OS', async () => {
    await expect(runDueDateAlerts()).resolves.toBeUndefined();
    const avisos = await avisosDaOS();
    expect(avisos).toHaveLength(1);
    expect(avisos[0].company_id).toBe(A.companyId);
  });

  it('alerta não repete aviso', async () => {
    await runDueDateAlerts();
    expect(await avisosDaOS()).toHaveLength(1);
  });
});
