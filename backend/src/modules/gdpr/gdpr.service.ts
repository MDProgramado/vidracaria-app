import db from '../../config/database';
import crypto from 'crypto';
import { env } from '../../config/env';

export class GdprService {
  /**
   * Registra uma nova solicitação de exclusão de dados pelo cliente.
   */
  async requestDeletion(clientId: string) {
    const client = await db('clients').where({ id: clientId }).first();
    if (!client) throw new Error('Cliente não encontrado');

    const [request] = await db('gdpr_requests').insert({
      client_id: clientId,
      status: 'PENDING',
    }).returning('*');

    return request;
  }

  /**
   * Lista solicitações GDPR para o painel Admin
   */
  async getRequests() {
    return db('gdpr_requests')
      .join('clients', 'gdpr_requests.client_id', 'clients.id')
      .select('gdpr_requests.*', 'clients.name as client_name', 'clients.phone as client_phone')
      .orderBy('requested_at', 'desc');
  }

  /**
   * Processa a deleção/anonimização do cliente irreversivelmente.
   * Mantém os registros de orçamentos e financeiro para conformidade fiscal.
   */
  async processDeletion(requestId: string, adminId: string) {
    const request = await db('gdpr_requests').where({ id: requestId }).first();
    if (!request) throw new Error('Solicitação GDPR não encontrada');
    if (request.status === 'PROCESSED') throw new Error('Solicitação já processada');

    const clientId = request.client_id;
    const client = await db('clients').where({ id: clientId }).first();
    if (!client) throw new Error('Cliente não encontrado');

    // Hashing irreversível para o telefone (mantém UNIQUE contraint sem expor dado original)
    const phoneHash = crypto.createHash('sha256').update(client.phone + env.JWT_SECRET).digest('hex').substring(0, 15);

    await db.transaction(async (trx) => {
      // 1. Anonimiza o Cliente
      await trx('clients').where({ id: clientId }).update({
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
      await trx('contacts').where({ client_id: clientId }).update({
        name: 'Contato Anonimizado',
        phone: null,
        email: null,
      });

      // 3. Anonimiza Obras (Worksites)
      await trx('client_worksites').where({ client_id: clientId }).update({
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
      await trx('attachments').where({ client_id: clientId }).del();

      // 5. Remove Fotos e Assinaturas das OS desse cliente
      // Buscar as OSs desse cliente
      const orders = await trx('work_orders')
        .join('budgets', 'work_orders.budget_id', 'budgets.id')
        .where('budgets.client_id', clientId)
        .select('work_orders.id');
        
      const orderIds = orders.map(o => o.id);
      
      if (orderIds.length > 0) {
        await trx('install_photos').whereIn('order_id', orderIds).del();
        await trx('install_signatures').whereIn('order_id', orderIds).update({
          signature_image: null,
          signed_by_name: 'Anonimizado'
        });
      }

      // 6. Remove fotos de medição dos orçamentos
      const budgets = await trx('budgets').where({ client_id: clientId }).select('id');
      const budgetIds = budgets.map(b => b.id);

      if (budgetIds.length > 0) {
        const measurements = await trx('measurements').whereIn('budget_id', budgetIds).select('id');
        const measurementIds = measurements.map(m => m.id);
        
        if (measurementIds.length > 0) {
          await trx('measurement_photos').whereIn('measurement_id', measurementIds).del();
        }
      }

      // 7. Atualiza o status da requisição
      await trx('gdpr_requests').where({ id: requestId }).update({
        status: 'PROCESSED',
        processed_at: new Date(),
        processed_by: adminId,
      });

      // 8. Log de Auditoria
      await trx('audit_logs').insert({
        user_id: adminId,
        action: 'GDPR_DELETION_PROCESSED',
        entity: 'clients',
        entity_id: clientId,
        old_values: JSON.stringify({ status: 'PENDING' }),
        new_values: JSON.stringify({ status: 'PROCESSED', anonimized: true }),
      });
    });

    return { success: true, message: 'Dados anonimizados com sucesso.' };
  }

  /**
   * Rejeita uma solicitação de exclusão GDPR com justificativa.
   */
  async rejectDeletion(requestId: string, adminId: string, reason?: string) {
    const request = await db('gdpr_requests').where({ id: requestId }).first();
    if (!request) throw new Error('Solicitação GDPR não encontrada');
    if (request.status !== 'PENDING') throw new Error('Solicitação já foi finalizada');

    await db('gdpr_requests').where({ id: requestId }).update({
      status: 'REJECTED',
      processed_at: new Date(),
      processed_by: adminId,
    });

    await db('audit_logs').insert({
      user_id: adminId,
      action: 'GDPR_DELETION_REJECTED',
      entity: 'gdpr_requests',
      entity_id: requestId,
      old_values: JSON.stringify({ status: 'PENDING' }),
      new_values: JSON.stringify({ status: 'REJECTED', reason: reason || 'Nenhuma justificativa informada' }),
    });

    return { success: true, message: 'Solicitação de exclusão rejeitada com sucesso.' };
  }
}

export const gdprService = new GdprService();
