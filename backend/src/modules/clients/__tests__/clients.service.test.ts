import db from '../../../config/database';
import { clientsService } from '../clients.service';
import { itNaEmpresa } from '../../../__tests__/helpers/empresaDeTeste';
import { TEMPLATE_COMPANY_ID } from '../../../shared/companies';

describe('Clients Service', () => {
  beforeEach(async () => {
    await db('consents').del();
    await db('attachments').del();
    await db('contacts').del();
    await db('client_worksites').del();
    // removed db('clients').del() to avoid fk conflicts
  });

  afterAll(async () => {
    await db('consents').del();
    await db('attachments').del();
    await db('contacts').del();
    await db('client_worksites').del();
    // removed db('clients').del() to avoid fk conflicts
  });

  itNaEmpresa('should create a PF client with minimum data', async () => {
    const phone = `119${Math.floor(Math.random() * 100000000).toString().padStart(8, '0')}`;
    const client = await clientsService.createClient({
      name: 'João PF',
      phone,
      type: 'PF',
      privacy_accepted: true,
    }, '127.0.0.1');

    expect(client).toBeDefined();
    expect(client.name).toBe('João PF');
    expect(client.phone).toBe(phone);
  });

  itNaEmpresa('should create a PJ client with CNPJ and save privacy consent', async () => {
    const phone = `119${Math.floor(Math.random() * 100000000).toString().padStart(8, '0')}`;
    const client = await clientsService.createClient({
      name: 'Empresa PJ',
      phone,
      type: 'PJ',
      cpf_cnpj: '12345678000199',
      privacy_accepted: true,
    }, '127.0.0.1');

    expect(client.type).toBe('PJ');
    expect(client.phone).toBe(phone);

    // Check consent
    const consent = await db('consents').where({ client_id: client.id }).first();
    expect(consent).toBeDefined();
    expect(consent.ip_address).toBe('127.0.0.1');
  });

  itNaEmpresa('should reject creation if phone is duplicated', async () => {
    const phone = `119${Math.floor(Math.random() * 100000000).toString().padStart(8, '0')}`;
    await clientsService.createClient({
      name: 'Cliente 1',
      phone,
      type: 'PF',
      privacy_accepted: true,
    }, '127.0.0.1');

    await expect(
      clientsService.createClient({
        name: 'Cliente 2',
        phone,
        type: 'PF',
        privacy_accepted: true,
      }, '127.0.0.1')
    ).rejects.toThrow('Telefone já cadastrado');
  });

  itNaEmpresa('should soft delete client and related records', async () => {
    const client = await clientsService.createClient({
      name: 'Delete Me',
      phone: `119${Math.floor(Math.random() * 100000000).toString().padStart(8, '0')}`,
      type: 'PF',
      privacy_accepted: true,
    }, '127.0.0.1');

    await clientsService.createWorksite(client.id, {
      nickname: 'Obra 1'
    });

    await clientsService.createContact(client.id, {
      name: 'Contato 1',
      is_decision_maker: true,
      is_technical: false
    });

    const result = await clientsService.deleteClient(client.id);
    expect(result.success).toBe(true);

    // Verify soft delete
    const worksite = await db('client_worksites').where({ client_id: client.id }).first();
    expect(worksite.deleted_at).not.toBeNull();

    const contact = await db('contacts').where({ client_id: client.id }).first();
    expect(contact.deleted_at).not.toBeNull();

    const fetchDeleted = await db('clients').where({ id: client.id }).whereNull('deleted_at').first();
    expect(fetchDeleted).toBeUndefined();
  });

  itNaEmpresa('should search clients by phone or name', async () => {
    await clientsService.createClient({ name: 'Maria Silva', phone: `119${Math.floor(Math.random() * 100000000).toString().padStart(8, '0')}`, type: 'PF', privacy_accepted: true }, '127.0.0.1');
    await clientsService.createClient({ name: 'João Santos', phone: `119${Math.floor(Math.random() * 100000000).toString().padStart(8, '0')}`, type: 'PF', privacy_accepted: true }, '127.0.0.1');

    const resultName = await clientsService.getClients({ search: 'Maria' });
    expect(resultName.data.length).toBeGreaterThanOrEqual(1);
    expect(resultName.data[0].name).toContain('Maria');

    const clients = await clientsService.getClients({ search: 'João' });
    expect(clients.data.length).toBeGreaterThanOrEqual(1);
    expect(clients.data[0].name).toContain('João');
  });

  itNaEmpresa('should update client and reject if phone belongs to another', async () => {
    const client1 = await clientsService.createClient({ name: 'C1', phone: `119${Math.floor(Math.random() * 100000000).toString().padStart(8, '0')}`, type: 'PF', privacy_accepted: true }, '127.0.0.1');
    const client2 = await clientsService.createClient({ name: 'C2', phone: `119${Math.floor(Math.random() * 100000000).toString().padStart(8, '0')}`, type: 'PF', privacy_accepted: true }, '127.0.0.1');

    const updated = await clientsService.updateClient(client1.id, { name: 'C1 Updated' });
    expect(updated.name).toBe('C1 Updated');

    await expect(
      clientsService.updateClient(client2.id, { phone: client1.phone })
    ).rejects.toThrow('Telefone já cadastrado');
  });

  itNaEmpresa('should search clients specifically by phone', async () => {
    const targetPhone = `119${Math.floor(Math.random() * 100000000).toString().padStart(8, '0')}`;
    await clientsService.createClient({ name: 'Search Phone Target', phone: targetPhone, type: 'PF', privacy_accepted: true }, '127.0.0.1');

    const result = await clientsService.getClients({ search: targetPhone });
    expect(result.data.length).toBeGreaterThanOrEqual(1);
    expect(result.data[0].phone).toBe(targetPhone);
  });

  itNaEmpresa('should add linked worksite (obra) to PJ client', async () => {
    const pjClient = await clientsService.createClient({
      name: 'Vidros Corp PJ',
      phone: `119${Math.floor(Math.random() * 100000000).toString().padStart(8, '0')}`,
      type: 'PJ',
      cpf_cnpj: '98765432000188',
      privacy_accepted: true
    }, '127.0.0.1');

    const worksite = await clientsService.createWorksite(pjClient.id, {
      nickname: 'Obra Galpão Comercial',
      street: 'Av Paulista',
      number: '1000',
      city: 'São Paulo',
      state: 'SP'
    });

    expect(worksite).toBeDefined();
    expect(worksite.client_id).toBe(pjClient.id);
    expect(worksite.nickname).toBe('Obra Galpão Comercial');
  });

  itNaEmpresa('should add influencer contact to client', async () => {
    const client = await clientsService.createClient({
      name: 'Cliente com Influenciador',
      phone: `119${Math.floor(Math.random() * 100000000).toString().padStart(8, '0')}`,
      type: 'PF',
      privacy_accepted: true
    }, '127.0.0.1');

    const influencerContact = await clientsService.createContact(client.id, {
      name: 'Arquiteto Pedro (Influenciador)',
      phone: '11987654321',
      role: 'ARQUITETO',
      is_decision_maker: false,
      is_technical: true
    });

    expect(influencerContact).toBeDefined();
    expect(influencerContact.client_id).toBe(client.id);
    expect(influencerContact.is_technical).toBe(true);
  });

  itNaEmpresa('should reject soft delete if client has active work orders', async () => {
    const client = await clientsService.createClient({
      name: 'Client With Order',
      phone: `119${Math.floor(Math.random() * 100000000).toString().padStart(8, '0')}`,
      type: 'PF',
      privacy_accepted: true,
    }, '127.0.0.1');

    const [budget] = await db('budgets').insert({
      company_id: TEMPLATE_COMPANY_ID,
      number: Math.floor(Math.random() * 90000) + 10000,
      client_id: client.id,
      total: 1000,
      status: 'APROVADO_OS_GERADA'
    }).returning('*');

    await db('work_orders').insert({
      company_id: TEMPLATE_COMPANY_ID,
      number: Math.floor(Math.random() * 90000) + 10000,
      budget_id: budget.id,
      status: 'PRONTO_PARA_INSTALACAO'
    });

    await expect(clientsService.deleteClient(client.id)).rejects.toThrow('ordens de serviço pendentes');
  });

  itNaEmpresa('should upload, list, and delete client attachments', async () => {
    const client = await clientsService.createClient({
      name: 'Client Attachment Test',
      phone: `119${Math.floor(Math.random() * 100000000).toString().padStart(8, '0')}`,
      type: 'PF',
      privacy_accepted: true,
    }, '127.0.0.1');

    const fakeFile = {
      buffer: Buffer.from('dummy content'),
      originalname: 'projeto_planta.pdf',
      mimetype: 'application/pdf'
    };

    const attachment = await clientsService.uploadAttachment(client.id, fakeFile, 'Projeto 1');
    expect(attachment).toBeDefined();
    expect(attachment.client_id).toBe(client.id);
    expect(attachment.tag).toBe('Projeto 1');

    const list = await clientsService.getAttachments(client.id);
    expect(list.length).toBe(1);
    expect(list[0].id).toBe(attachment.id);

    const delRes = await clientsService.deleteAttachment(attachment.id);
    expect(delRes.success).toBe(true);

    const listAfter = await clientsService.getAttachments(client.id);
    expect(listAfter.length).toBe(0);
  });
});
