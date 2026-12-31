import { imageQueue } from '../config/queue';
import { logger } from '../shared/logger';
import { storage } from '../shared/storage';
import { generateItemPreview } from '../shared/imageGeneration.service';
import { recoverStaleGenerating } from '../modules/budgetImages/itemImage.service';
import db from '../config/database';
import { scoped } from '../shared/companyScope';
import { rodarJobNaEmpresa } from '../shared/jobsDaEmpresa';

/**
 * Job assíncrono de geração de preview (Fonte 2).
 *
 * Disparado quando a foto base do ambiente é anexada ou o item é salvo.
 * NUNCA dentro de pdfGenerator.ts. Estados: sem_geracao -> gerando ->
 * pendente_aprovacao (sucesso) | erro_geracao (falha, cai p/ fallback Fonte 1).
 */
export function startImageGenerationWorker(): void {
  // Independe da fila/Redis: recupera itens presos em "gerando" além do
  // timeout (worker caiu no meio, fila fora no momento do enqueue, etc.).
  const sweep = () =>
    recoverStaleGenerating().catch((err) =>
      logger.error(`[ImageGenJob] Falha no sweep de recuperação: ${err.message}`)
    );
  sweep();
  const sweepTimer = setInterval(sweep, 10 * 60 * 1000);
  if (typeof (sweepTimer as any).unref === 'function') (sweepTimer as any).unref();

  if (!imageQueue) {
    logger.warn('[ImageGenJob] Fila de geração indisponível — worker não iniciado (recuperação ativa)');
    return;
  }

  imageQueue.process((job) => processarGeracaoDeImagem(job.data));

  logger.info('[ImageGenJob] Worker de geração de imagens inicializado');
}

/**
 * Processa um pedido de geração de preview. Roda na empresa do job: o item
 * de outra empresa não é achado, e o job sem empresa falha sem mexer em nada.
 */
export async function processarGeracaoDeImagem(data: { itemId: string; companyId?: string }) {
  const { itemId } = data;
  return rodarJobNaEmpresa(data, 'ImageGenJob', async () => {
    logger.info(`[ImageGenJob] Processando item ${itemId}`);

    try {
      const item = await scoped('budget_items').where('id', itemId).first();
      if (!item) throw new Error(`Item ${itemId} não encontrado`);

      // Nada a gerar (sem foto base) — mantém sem_geracao e não trava em "gerando".
      if (!item.base_photo_url) {
        await scoped('budget_items')
          .where('id', itemId)
          .update({ image_gen_status: 'sem_geracao', image_gen_error: null, image_gen_started_at: null });
        return { status: 'sem_geracao', itemId };
      }

      // Marca como gerando (persistido; se o worker cair a meio caminho,
      // o polling/fallback não fica preso — ver recuperação abaixo).
      await scoped('budget_items')
        .where('id', itemId)
        .update({ image_gen_status: 'gerando', image_gen_error: null, image_gen_started_at: db.fn.now() });

      const base = await storage.getFile(item.base_photo_url);
      if (!base || !base.buffer || base.buffer.length === 0) {
        throw new Error('Foto base do ambiente indisponível no storage');
      }

      const base64 = base.buffer.toString('base64');
      const prompt = buildPrompt(item);

      const result = await generateItemPreview(base64, prompt);

      const buffer = Buffer.from(result.b64, 'base64');
      const url = await storage.saveFile({
        buffer,
        originalname: `item_${itemId.substring(0, 8)}_preview.${extFromMime(result.contentType)}`,
        mimetype: result.contentType,
      }, 'imagens');

      if (!url) {
        throw new Error('Falha ao persistir a imagem gerada');
      }

      // Sucesso: pronta para aprovação (liberada apenas após Aprovar).
      await scoped('budget_items')
        .where('id', itemId)
        .update({
          image_gen_status: 'pendente_aprovacao',
          generated_image_url: url,
          image_gen_error: null,
        });

      logger.info(`[ImageGenJob] Preview pronto para aprovação (item ${itemId})`);
      return { status: 'pendente_aprovacao', itemId };
    } catch (err: any) {
      // Falha: nunca deixa o item preso em "gerando" — marca erro e o PDF
      // cai automaticamente para o fallback da Fonte 1 (sem bloquear nada).
      logger.error(`[ImageGenJob] Falha na geração do item ${itemId}: ${err.message}`);
      await scoped('budget_items')
        .where('id', itemId)
        .update({
          image_gen_status: 'erro_geracao',
          image_gen_error: String(err.message || 'Erro ao gerar imagem').slice(0, 500),
        }).catch(() => {});
      throw err;
    }
  });
}

/** Monta o prompt de edição em português baseado na descrição do item. */
function buildPrompt(item: any): string {
  const desc = (item.description || 'item de vidro').trim();
  return (
    'Edite esta foto do ambiente aplicando a seguinte solução de vidro/arquitetura ' +
    `exatamente no local evidenciado: "${desc}". ` +
    'Mantenha o ambiente real, iluminação e perspectiva idênticos. ' +
    'Realismo fotográfico, sem marca d\'água, sem texto, sem assinatura.'
  );
}

function extFromMime(mime: string): string {
  if (mime.includes('jpeg')) return 'jpg';
  if (mime.includes('webp')) return 'webp';
  return 'png';
}
