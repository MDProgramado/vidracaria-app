import db from '../../config/database';
import { scoped, withCompany } from '../../shared/companyScope';
import { CompleteInstallSchema } from './installs.schema';

/** Usada pelo controller antes de salvar fotos: B não deixa arquivo no servidor. */
export async function conferirOSDaEmpresa(orderId: string): Promise<void> {
  if (!(await scoped('work_orders').where('id', orderId).first())) {
    throw new Error('Ordem de serviço não encontrada.');
  }
}

export const installsService = {
  async completeInstall(orderId: string, data: any, photoUrls: string[], signatureUrl?: string) {
    const validated = CompleteInstallSchema.parse(data);

    // Regras de negócio
    if (photoUrls.length === 0) {
      throw new Error('ANTI-010: É obrigatório enviar pelo menos 1 foto da instalação concluída.');
    }

    if (validated.refused) {
      if (photoUrls.length < 2) {
        throw new Error('ANTI-011: Se o cliente recusou a assinatura, é obrigatório enviar pelo menos 2 fotos do serviço.');
      }
    } else {
      if (!signatureUrl) {
        throw new Error('ANTI-011: É obrigatório colher a assinatura do cliente ou marcar a recusa.');
      }
    }

    // Iniciar transação
    await db.transaction(async (trx) => {
      const os = await scoped('work_orders', trx).where('id', orderId).first();
      if (!os) throw new Error('Ordem de serviço não encontrada.');

      // 1. Inserir Fotos
      const photosToInsert = photoUrls.map(url => ({
        order_id: orderId,
        photo_url: url
      }));
      await trx('install_photos').insert(withCompany(photosToInsert));

      // 2. Inserir Assinatura
      await trx('install_signatures').insert(withCompany({
        order_id: orderId,
        signature_image: signatureUrl || null,
        signed_by_name: validated.signed_by_name || null,
        refused: validated.refused,
        refusal_reason: validated.refusal_reason || null
      }));

      // 3. Atualizar Status da OS e ajustar due_date se estiver nulo (e.g., saldo de 50/50)
      const today = new Date();
      const currentOrder = await scoped('work_orders', trx).where('id', orderId).first();
      
      const updatePayload: any = {
        status: 'CONCLUIDO_AGUARDANDO_PAGAMENTO',
        updated_at: today
      };

      if (!currentOrder.due_date) {
        updatePayload.due_date = today;
      }

      await scoped('work_orders', trx)
        .where('id', orderId)
        .update(updatePayload);

      // 4. Registrar Evento
      await trx('order_events').insert(withCompany({
        order_id: orderId,
        status_from: currentOrder?.status || 'EM_INSTALACAO',
        status_to: 'CONCLUIDO_AGUARDANDO_PAGAMENTO',
        user_id: data.user_id || null
      }));
    });

    return { success: true };
  }
};
