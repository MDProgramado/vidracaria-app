import { gdprService } from '../gdpr.service';
import db from '../../../config/database';
import { itNaEmpresa } from '../../../__tests__/helpers/empresaDeTeste';
import { TEMPLATE_COMPANY_ID } from '../../../shared/companies';

/** Etapa 4: o pedido nasce pelo link da empresa, sem cliente, e o ADMIN liga depois. */
async function pedidoLigadoA(clienteId: string | null, nome: string): Promise<string> {
  await gdprService.criarPedidoPublico(TEMPLATE_COMPANY_ID, { nome, telefone: '71999990000' });
  const { id } = await db('gdpr_requests').where({ contact_name: nome }).orderBy('requested_at', 'desc').first();
  if (clienteId) await gdprService.vincularCliente(id, clienteId);
  return id;
}

describe('GdprService Comprehensive Unit Tests', () => {
  let clientId: string;
  let requestId: string;
  let adminUuid: string;

  beforeAll(async () => {
    // Create test admin user
    const uniqueEmail = `admin_gdpr_${Date.now()}@example.com`;
    const [user] = await db('users').insert({
      company_id: TEMPLATE_COMPANY_ID,
      name: 'Admin GDPR Test',
      email: uniqueEmail,
      password_hash: 'hashedpassword',
      role: 'ADMIN'
    }).returning('*');
    adminUuid = user.id;

    // Create test client
    const [client] = await db('clients').insert({
      company_id: TEMPLATE_COMPANY_ID,
      name: 'Cliente Para Deletar LGPD',
      phone: `1198${Math.floor(100000 + Math.random() * 900000)}`,
      type: 'PF',
      email: 'lgpd_test@example.com'
    }).returning('*');
    clientId = client.id;
  });

  afterAll(async () => {
    if (clientId) {
      // Cleanup in reverse FK dependency order
      await db('gdpr_requests').where({ client_id: clientId }).del().catch(() => {});
      const budgets = await db('budgets').where({ client_id: clientId }).select('id');
      const budgetIds = budgets.map((b: any) => b.id);
      if (budgetIds.length > 0) {
        const orders = await db('work_orders').whereIn('budget_id', budgetIds).select('id');
        const orderIds = orders.map((o: any) => o.id);
        if (orderIds.length > 0) {
          await db('install_signatures').whereIn('order_id', orderIds).del().catch(() => {});
          await db('install_photos').whereIn('order_id', orderIds).del().catch(() => {});
          await db('purchase_lists').whereIn('order_id', orderIds).del().catch(() => {});
          await db('work_orders').whereIn('id', orderIds).del().catch(() => {});
        }
        const measurements = await db('measurements').whereIn('budget_id', budgetIds).select('id');
        const mIds = measurements.map((m: any) => m.id);
        if (mIds.length > 0) {
          await db('measurement_photos').whereIn('measurement_id', mIds).del().catch(() => {});
          await db('measurements').whereIn('id', mIds).del().catch(() => {});
        }
        await db('budgets').whereIn('id', budgetIds).del().catch(() => {});
      }
      await db('clients').where({ id: clientId }).del().catch(() => {});
    }
    if (adminUuid) {
      await db('users').where({ id: adminUuid }).del().catch(() => {});
    }
  });

  itNaEmpresa('lists all GDPR requests', async () => {
    const list = await gdprService.getRequests();
    expect(Array.isArray(list)).toBe(true);
  });

  itNaEmpresa('creates a new deletion request for client', async () => {
    const id = await pedidoLigadoA(clientId, `Pedido do serviço ${Date.now()}`);
    const req = await db('gdpr_requests').where({ id }).first();
    expect(req.client_id).toBe(clientId);
    expect(req.status).toBe('PENDING');
    requestId = req.id;
  });

  itNaEmpresa('processes client data anonymization and deletion', async () => {
    if (!requestId) return;

    // Create budget, order, measurement, photos & signatures for client to exercise ALL deletion branches
    const [budget] = await db('budgets').insert({
      company_id: TEMPLATE_COMPANY_ID,
      client_id: clientId,
      number: Math.floor(Math.random() * 90000) + 10000,
      subtotal: 500,
      total: 500,
      status: 'EM_ELABORACAO'
    }).returning('*');

    const [order] = await db('work_orders').insert({
      company_id: TEMPLATE_COMPANY_ID,
      budget_id: budget.id,
      number: Math.floor(Math.random() * 90000) + 10000,
      status: 'EM_INSTALACAO'
    }).returning('*');

    const [measurement] = await db('measurements').insert({
      company_id: TEMPLATE_COMPANY_ID,
      budget_id: budget.id
    }).returning('*');

    await db('install_photos').insert({
      company_id: TEMPLATE_COMPANY_ID,
      order_id: order.id,
      photo_url: 'https://example.com/photo.jpg',
      photo_type: 'ANTES'
    }).catch(() => {});

    await db('install_signatures').insert({
      company_id: TEMPLATE_COMPANY_ID,
      order_id: order.id,
      signature_image: 'base64data',
      signed_by_name: 'Cliente Nome'
    }).catch(() => {});

    await db('measurement_photos').insert({
      company_id: TEMPLATE_COMPANY_ID,
      measurement_id: measurement.id,
      photo_url: 'https://example.com/mphoto.jpg'
    }).catch(() => {});

    const result = await gdprService.processDeletion(requestId, adminUuid);
    expect(result.success).toBe(true);

    const clientAfter = await db('clients').where({ id: clientId }).first();
    expect(clientAfter.name).toBe('Cliente Anonimizado');
    expect(clientAfter.email).toBeNull();
  });

  itNaEmpresa('throws error when trying to re-process an already processed request', async () => {
    if (!requestId) return;

    await expect(
      gdprService.processDeletion(requestId, adminUuid)
    ).rejects.toThrow('Solicitação já processada');
  });

  itNaEmpresa('throws error for non-existent client request', async () => {
    const nome = `Pedido sem cliente ${Date.now()}`;
    const id = await pedidoLigadoA(null, nome);
    await expect(
      gdprService.vincularCliente(id, '00000000-0000-0000-0000-000000000000')
    ).rejects.toThrow('Cliente não encontrado');
    await db('gdpr_requests').where({ id }).del();
  });

  itNaEmpresa('rejects a deletion request with justification', async () => {
    const [c] = await db('clients').insert({
      company_id: TEMPLATE_COMPANY_ID,
      name: 'Client Reject Test',
      phone: `1197${Math.floor(100000 + Math.random() * 900000)}`,
      type: 'PF'
    }).returning('*');

    const req = { id: await pedidoLigadoA(c.id, `Pedido para recusar ${Date.now()}`) };
    const rejRes = await gdprService.rejectDeletion(req.id, adminUuid, 'Possui OS pendente');
    expect(rejRes.success).toBe(true);

    const reqAfter = await db('gdpr_requests').where({ id: req.id }).first();
    expect(reqAfter.status).toBe('REJECTED');

    await db('gdpr_requests').where({ id: req.id }).del();
    await db('clients').where({ id: c.id }).del();
  });

  itNaEmpresa('throws error for non-existent request id', async () => {
    await expect(
      gdprService.processDeletion('00000000-0000-0000-0000-000000000000', adminUuid)
    ).rejects.toThrow('Solicitação GDPR não encontrada');
  });
});
