import { Request, Response } from 'express';
import { scoped } from '../../shared/companyScope';
import { recordFeedback, getErrorStats } from '../../shared/aiLearning.service';

export class AIController {
  /**
   * POST /api/ai/feedback
   * Registra o feedback explícito do vidraceiro para um item sugerido pela IA.
   */
  public async feedback(req: Request, res: Response) {
    try {
      const {
        log_id,
        item_id,
        feedback_type,
        final_price,
      } = req.body || {};

      if (!log_id || !item_id) {
        return res.status(400).json({ error: 'Campos log_id e item_id são obrigatórios.' });
      }

      const validTypes = ['accepted', 'adjusted', 'rejected'];
      if (!validTypes.includes(feedback_type)) {
        return res.status(400).json({ error: 'feedback_type inválido.' });
      }

      // O item e o registro da IA têm de ser da empresa (404, nada muda).
      const item = await scoped('budget_items').where('id', item_id).first();
      if (!item) {
        return res.status(404).json({ error: 'Item do orçamento não encontrado.' });
      }

      const finalUnit = final_price != null ? Number(final_price) : Number(item.unit_price);
      const finalPrices = {
        vidro_price_per_m2: item.item_type === 'VIDRO' ? finalUnit : null as any,
        accessory_prices: item.item_type === 'ACESSORIO' ? { [item.description]: finalUnit } : {},
        labor_price: item.item_type === 'MAO_DE_OBRA' ? finalUnit : null as any,
        confidence: (item.ai_confidence as any) || 'medium',
      };

      const registrado = await recordFeedback(log_id, finalPrices, feedback_type);
      if (!registrado) {
        return res.status(404).json({ error: 'Registro da IA não encontrado.' });
      }

      // Se o vidraceiro aceitou ou ajustou, marca o item como revisado (não é
      // mais uma sugestão pendente). 'rejected' mantém o item para nova sugestão.
      const isReviewed = feedback_type === 'accepted' || feedback_type === 'adjusted';
      if (isReviewed && item.ai_suggested) {
        await scoped('budget_items').where('id', item_id).update({ ai_suggested: false });
      }

      return res.status(200).json({ success: true });
    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  }

  /**
   * GET /api/ai/performance
   * Estatísticas de desempenho da IA para o dashboard.
   */
  public async performance(req: Request, res: Response) {
    try {
      const stats = await getErrorStats();
      return res.status(200).json(stats);
    } catch (e: any) {
      return res.status(500).json({ error: e.message });
    }
  }
}

export const aiController = new AIController();
