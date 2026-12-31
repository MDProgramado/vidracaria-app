import db from '../../config/database';
import crypto from 'crypto';
import { env } from '../../config/env';
import { scoped, withCompany } from '../../shared/companyScope';
import { runAsCompany } from '../../shared/companyContext';
import { ehUuid, PedidoPublico } from './gdpr.schema';

export class GdprService {
  /**
   * Nome da vidraçaria do link público, ou null se o id não for de uma empresa.
   * A tabela companies não tem trava, então a busca funciona sem login.
   */
  async nomeDaEmpresa(companyId: string): Promise<string | null> {
    if (!ehUuid(companyId)) return null;
    const empresa = await db('companies').where({ id: companyId }).first('name');
    return empresa?.name ?? null;
  }

  /**
   * Pedido público de exclusão de dados, pelo link da vidraçaria (etapa 4).
   * Nasce na empresa do link, sem cliente ligado: o sistema não procura a
   * pessoa em várias empresas. O ADMIN liga o pedido a um cliente depois.
   */
  async criarPedidoPublico(companyId: string, dados: PedidoPublico): Promise<void> {
    await runAsCompany(companyId, async () => {
      await db('gdpr_requests').insert(withCompany({
        client_id: null,
        status: 'PENDING',
        contact_name: dados.nome,
        contact_phone: dados.telefone ?? null,
        contact_email: dados.email ?? null,
        message: dados.mensagem ?? null,
      }));
    });
  }

  /**
   * Liga um pedido sem cliente a um cliente da mesma empresa.
   */
  async vincularCliente(requestId: string, clientId: string) {
    const request = await scoped('gdpr_requests').where({ id: requestId }).first();
    if (!request) throw new Error('Solicitação GDPR não encontrada');
    if (request.client_id) throw new Error('O pedido já está ligado a um cliente');
    const client = await scoped('clients').where({ id: clientId }).first('id');
    if (!client) throw new Error('Cliente não encontrado');

    // Só liga se ainda estiver sem cliente: dois cliques ao mesmo tempo não trocam o cliente.
    const ligados = await scoped('gdpr_requests').where({ id: requestId }).whereNull('client_id').update({ client_id: clientId });
    if (ligados === 0) throw new Error('O pedido já está ligado a um cliente');
    return { success: true };
  }

  /**
   * Lista solicitações GDPR para o painel Admin
   */
  async getRequests() {
    // leftJoin: pedido do link público chega sem cliente (etapa 4).
    return scoped('gdpr_requests')
      .leftJoin('clients', 'gdpr_requests.client_id', 'clients.id')
      .select('gdpr_requests.*', 'clients.name as client_name', 'clients.phone as client_phone')
      .orderBy('requested_at', 'desc');
  }

  /**
   * Processa a deleção/anonimização do cliente irreversivelmente.
   * Mantém os registros de orçamentos e financeiro para conformidade fiscal.
   */
  async processDeletion(requestId: string, adminId: string) {
    const request = await scoped('gdpr_requests').where({ id: requestId }).first();
    if (!request) throw new Error('Solicitação GDPR não encontrada');
    if (request.status === 'PROCESSED') throw new Error('Solicitação já processada');

    const clientId = request.client_id;
    if (!clientId) throw new Error('Ligue o pedido a um cliente antes de processar.');
    const client = await scoped('clients').where({ id: clientId }).first();
    if (!client) throw new Error('Cliente não encontrado');

    // Hashing irreversível para o telefone (mantém UNIQUE contraint sem expor dado original)
    const phoneHash = crypto.createHash('sha256').update(client.phone + env.JWT_SECRET).digest('hex').substring(0, 15);

    await db.transaction(async (trx) => {
      // 1. Anonimiza o Cliente
      await scoped('clients', trx).where({ id: clientId }).update({
        name: 'Cliente Anonimizado',
        phone: `ANON_${phoneHash}`,
        cpf_cnpj: null,
        email: null,
        billing_cep: null,
        billing_street: null,
        billing_number: null,
        billing_complement: null,
        billing_neighborhood: null,
        billing_city: null,
        billing_state: null,
      });

      // 2. Anonimiza Contatos
      await scoped('contacts', trx).where({ client_id: clientId }).update({
        name: 'Contato Anonimizado',
        phone: null,
        email: null,
      });

      // 3. Anonimiza Obras (Worksites)
      await scoped('client_worksites', trx).where({ client_id: clientId }).update({
        nickname: 'Obra Anonimizada',
        cep: null,
        street: null,
        number: null,
        complement: null,
        neighborhood: null,
        city: null,
        state: null,
        contact_name: null,
        contact_phone: null,
      });

      // 4. Remove Anexos (Arquivos pessoais do cliente)
      await scoped('attachments', trx).where({ client_id: clientId }).del();

      // 5. Remove Fotos e Assinaturas das OS desse cliente
      // Buscar as OSs desse cliente
      const orders = await scoped('work_orders', trx)
        .join('budgets', 'work_orders.budget_id', 'budgets.id')
        .where('budgets.client_id', clientId)
        .select('work_orders.id');
        
      const orderIds = orders.map(o => o.id);
      
      if (orderIds.length > 0) {
        await scoped('install_photos', trx).whereIn('order_id', orderIds).del();
        await scoped('install_signatures', trx).whereIn('order_id', orderIds).update({
          signature_image: null,
          signed_by_name: 'Anonimizado'
        });
      }

      // 6. Remove fotos de medição dos orçamentos
      const budgets = await scoped('budgets', trx).where({ client_id: clientId }).select('id');
      const budgetIds = budgets.map(b => b.id);

      if (budgetIds.length > 0) {
        const measurements = await scoped('measurements', trx).whereIn('budget_id', budgetIds).select('id');
        const measurementIds = measurements.map(m => m.id);
        
        if (measurementIds.length > 0) {
          await scoped('measurement_photos', trx).whereIn('measurement_id', measurementIds).del();
        }
      }

      // 7. Atualiza o status da requisição
      // O contato que a pessoa deixou no link público também sai (etapa 4).
      await scoped('gdpr_requests', trx).where({ id: requestId }).update({
        status: 'PROCESSED',
        processed_at: new Date(),
        processed_by: adminId,
        contact_name: null,
        contact_phone: null,
        contact_email: null,
        message: null,
      });

      // 8. Log de Auditoria
      await trx('audit_logs').insert(withCompany({
        user_id: adminId,
        action: 'GDPR_DELETION_PROCESSED',
        entity: 'clients',
        entity_id: clientId,
        old_values: JSON.stringify({ status: 'PENDING' }),
        new_values: JSON.stringify({ status: 'PROCESSED', anonimized: true }),
      }));
    });

    return { success: true, message: 'Dados anonimizados com sucesso.' };
  }

  /**
   * Rejeita uma solicitação de exclusão GDPR com justificativa.
   */
  async rejectDeletion(requestId: string, adminId: string, reason?: string) {
    const request = await scoped('gdpr_requests').where({ id: requestId }).first();
    if (!request) throw new Error('Solicitação GDPR não encontrada');
    if (request.status !== 'PENDING') throw new Error('Solicitação já foi finalizada');

    await scoped('gdpr_requests').where({ id: requestId }).update({
      status: 'REJECTED',
      processed_at: new Date(),
      processed_by: adminId,
    });

    await db('audit_logs').insert(withCompany({
      user_id: adminId,
      action: 'GDPR_DELETION_REJECTED',
      entity: 'gdpr_requests',
      entity_id: requestId,
      old_values: JSON.stringify({ status: 'PENDING' }),
      new_values: JSON.stringify({ status: 'REJECTED', reason: reason || 'Nenhuma justificativa informada' }),
    }));

    return { success: true, message: 'Solicitação de exclusão rejeitada com sucesso.' };
  }
}

export const gdprService = new GdprService();
