import db from '../../config/database';
import { scoped } from '../../shared/companyScope';
import { currentCompanyId } from '../../shared/companyContext';
import { imageQueue } from '../../config/queue';
import { logger } from '../../shared/logger';
import { paraCadaEmpresa } from '../../shared/jobsDaEmpresa';
import { referencePhotoService, deriveItemCategory } from '../budgets/referencePhoto.service';

/**
 * Operações de imagem por item do orçamento (Fonte 2 — preview com IA).
 *
 * - Anexar foto real do ambiente dispara a geração assíncrona (job).
 * - Aprovado: persiste o path/URL no item — não regenera a cada exportação.
 * - Descartado/erro/sem geração: o PDF cai para o fallback da Fonte 1.
 */

export const IMAGE_STATUS = {
  SEM_GERACAO: 'sem_geracao',
  GERANDO: 'gerando',
  PENDENTE_APROVACAO: 'pendente_aprovacao',
  APROVADO: 'aprovado',
  DESCARTADO: 'descartado',
  ERRO_GERACAO: 'erro_geracao',
} as const;

class ItemImageService {
  /** Anexa a foto base do ambiente a um item e dispara a geração (assíncrona). */
  async attachBasePhoto(itemId: string, photoUrl: string): Promise<any> {
    const item = await scoped('budget_items').where('id', itemId).first();
    if (!item) throw new Error('Item do orçamento não encontrado');

    // Normaliza a categoria do item (para o casamento com a Fonte 1 e o prompt).
    const category = item.category || deriveItemCategory(item.description) || null;

    const updateData: any = {
      base_photo_url: photoUrl,
      // Uma nova foto sempre gera uma nova simulação a ser aprovada.
      image_gen_status: IMAGE_STATUS.GERANDO,
      image_gen_error: null,
      // Marca o início da geração — o sweep de recuperação usa isso para não
      // deixar o item preso em "gerando" para sempre (fallback Fonte 1).
      image_gen_started_at: db.fn.now(),
    };
    if (category) updateData.category = category;
    if (item.generated_image_url) updateData.generated_image_url = null;

    await scoped('budget_items').where('id', itemId).update(updateData);

    const updated = await scoped('budget_items').where('id', itemId).first();
    this.invalidatePdfCache(item.budget_id);
    await this.enqueue(itemId);

    return updated;
  }

  /**
   * Qualquer mudança de imagem invalida o cache do PDF do orçamento para que
   * a próxima exportação reflita a imagem aprovada/descartada.
   */
  private async invalidatePdfCache(budgetId: string): Promise<void> {
    if (!budgetId) return;
    await scoped('budgets')
      .where('id', budgetId)
      .update({ pdf_url: null, updated_at: db.fn.now() })
      .catch(() => {});
  }

  /** Dispara o job de geração se houver fila disponível. */
  private async enqueue(itemId: string): Promise<void> {
    if (!imageQueue) {
      logger.warn('[ItemImage] Fila de imagem indisponível — geração não disparada (fallback Fonte 1)');
      // Não deixa o item preso em "gerando": sem fila, marca como sem geração.
      scoped('budget_items')
        .where('id', itemId)
        .update({
          image_gen_status: IMAGE_STATUS.SEM_GERACAO,
          image_gen_error: 'Fila de geração indisponível',
          image_gen_started_at: null,
        })
        .catch(() => {});
      return;
    }
    const jobId = `item-${itemId}`;
    try {
      // O id do job é fixo por item e a fila guarda os que falharam. Sem tirar
      // o que falhou (por exemplo, um job antigo, sem empresa), o novo não entra.
      const anterior = await imageQueue.getJob(jobId);
      if (anterior && (await anterior.isFailed())) await anterior.remove();
      // O job leva a empresa: o worker roda fora da requisição.
      await imageQueue.add({ itemId, companyId: currentCompanyId() }, {
        jobId,
        removeOnFail: false,
      });
    } catch (err: any) {
      logger.error(`[ItemImage] Falha ao enfileirar geração do item ${itemId}: ${err.message}`);
      // Nunca deixar o item preso em "gerando": se o Redis/fila não aceitou o
      // job, cai para o fallback da Fonte 1 (sem_geracao) em vez de travar o
      // polling do frontend para sempre.
      await scoped('budget_items')
        .where('id', itemId)
        .update({
          image_gen_status: IMAGE_STATUS.SEM_GERACAO,
          image_gen_error: 'Fila de geração indisponível',
          image_gen_started_at: null,
        })
        .catch(() => {});
    }
  }

  /** Aprova a imagem gerada — libera seu uso no PDF. */
  async approve(itemId: string): Promise<any> {
    const item = await scoped('budget_items').where('id', itemId).first();
    if (!item) throw new Error('Item do orçamento não encontrado');
    if (!item.generated_image_url) {
      throw new Error('Nenhuma imagem gerada para aprovar');
    }
    await scoped('budget_items')
      .where('id', itemId)
      .update({ image_gen_status: IMAGE_STATUS.APROVADO, image_gen_error: null });
    this.invalidatePdfCache(item.budget_id);
    return scoped('budget_items').where('id', itemId).first();
  }

  /** Descarta a imagem gerada — volta a valer o fallback da Fonte 1. */
  async reject(itemId: string): Promise<any> {
    const item = await scoped('budget_items').where('id', itemId).first();
    if (!item) throw new Error('Item do orçamento não encontrado');
    await scoped('budget_items')
      .where('id', itemId)
      .update({ image_gen_status: IMAGE_STATUS.DESCARTADO, generated_image_url: null, image_gen_error: null });
    this.invalidatePdfCache(item.budget_id);
    return scoped('budget_items').where('id', itemId).first();
  }

  /** Recupera pendências de aprovação de um orçamento (bloqueiam exportação). */
  async listPendings(budgetId: string): Promise<any[]> {
    const budget = await scoped('budgets').where('id', budgetId).first();
    if (!budget) throw new Error('Orçamento não encontrado');
    const rows = await scoped('budget_items')
      .where('budget_id', budgetId)
      .where('image_gen_status', IMAGE_STATUS.PENDENTE_APROVACAO)
      .orderBy('sort_order', 'asc');
    return rows || [];
  }

  /** Resolve a imagem em prioridade para o PDF (Fonte 2 aprovado → Fonte 1 → nada). */
  async resolvePdfImage(item: any): Promise<{ url?: string | null; caption?: string }> {
    // 1. Fonte 2 com status "aprovado"
    if (item.image_gen_status === IMAGE_STATUS.APROVADO && item.generated_image_url) {
      return {
        url: item.generated_image_url,
        caption: 'Simulação do resultado no ambiente enviado — imagem ilustrativa',
      };
    }
    // 2. Fonte 1 (foto de referência da categoria compatível)
    const ref = await referencePhotoService.findForItem(item);
    if (ref) {
      return { url: ref.photo_url, caption: 'Projeto similar já entregue' };
    }
    // 3. Nenhuma imagem (item sem imagem é melhor que imagem genérica/quebrada)
    return {};
  }
}

export const itemImageService = new ItemImageService();

/**
 * Recupera itens presos em "gerando" além do timeout de geração. Cobre os casos
 * em que o job nunca rodou ou o worker caiu a meio caminho (Redis fora,
 * processo reiniciado, enqueue que falhou antes desta proteção). Itens volta
 * para erro_geracao → o PDF cai para o fallback da Fonte 1 e o polling do
 * frontend para sozinho.
 *
 * Roda fora de uma requisição e varre todas as empresas, uma de cada vez: com a
 * trava do banco, uma consulta sem empresa no contexto não vê nenhum item.
 */
export async function recoverStaleGenerating(timeoutMinutes = 10): Promise<number> {
  const client: string = ((db.client.config as any)?.client || 'pg');
  const cutoff = client.includes('sqlite')
    ? db.raw(`datetime('now', '-${timeoutMinutes} minutes')`)
    : db.raw(`now() - interval '${timeoutMinutes} minutes'`);

  let count = 0;
  await paraCadaEmpresa('ItemImage', async () => {
    count += await scoped('budget_items')
      .where('image_gen_status', IMAGE_STATUS.GERANDO)
      .where((qb) => {
        // Presas: nunca marcaram início (rows anteriores à coluna) ou além do timeout.
        qb.whereNull('image_gen_started_at').orWhere('image_gen_started_at', '<', cutoff);
      })
      .update({
        image_gen_status: IMAGE_STATUS.ERRO_GERACAO,
        image_gen_error: 'Geração excedeu o tempo limite e foi cancelada (fallback Fonte 1)',
        image_gen_started_at: null,
      });
  });

  if (count > 0) {
    logger.warn(`[ItemImage] Recuperados ${count} item(ns) preso(s) em "gerando" → erro_geracao`);
  }
  return count;
}
