import { Request as Req, Response as Res } from 'express';
import { budgetService } from './budgets.service';
import { generateBudgetPdf } from './pdfGenerator';
import { parseBudgetSchema, updateBudgetSchema, updateBudgetStatusSchema } from './budgets.schema';
import { pdfQueue } from '../../config/queue';
import { ordersService } from '../orders/orders.service';
import { pricingService } from '../dashboard/pricing.service';
import { logger } from '../../shared/logger';
import db from '../../config/database';
import { scoped } from '../../shared/companyScope';
import { currentCompanyId } from '../../shared/companyContext';

/**
 * Orçamento ou cliente de outra empresa (ou inexistente): 404 (seção 9 do desenho).
 * Só essas duas mensagens: o ANTI-001 também diz "vidro não encontrado" e é 400.
 */
function statusDoErro(error: any, padrao: number): number {
  const msg = typeof error?.message === 'string' ? error.message : '';
  return /^(Cliente|Orçamento|Exemplo) não encontrado/.test(msg) ? 404 : padrao;
}

export class BudgetController {
  
  public async parse(req: Req, res: Res) {
    try {
      const { client_id, text, template_id, example_id } = parseBudgetSchema.shape.body.parse(req.body);
      const result = await budgetService.parseAndCreate(client_id, text, template_id, example_id);
      return res.status(200).json(result);
    } catch (error: any) {
      if (error.errors) return res.status(400).json({ error: error.errors });
      return res.status(statusDoErro(error, 400)).json({ error: error.message });
    }
  }

  public async delete(req: Req, res: Res) {
    try {
      const budgetId = req.params.id as string;
      await budgetService.deleteBudget(budgetId);
      return res.status(200).json({ success: true, message: 'Orçamento excluído com sucesso' });
    } catch (error: any) {
      return res.status(error.statusCode || 500).json({ error: error.message });
    }
  }

  public async getOne(req: Req, res: Res) {
    try {
      const budget = await budgetService.getBudget(req.params.id as string);
      if (!budget) return res.status(404).json({ error: 'Orçamento não encontrado' });
      return res.status(200).json(budget);
    } catch (error: any) {
      return res.status(500).json({ error: error.message });
    }
  }

  public async list(req: Req, res: Res) {
    try {
      const clientId = req.query.client_id as string | undefined;
      const search = req.query.search as string | undefined;
      const status = req.query.status as string | string[] | undefined;
      const period = req.query.period as string | undefined;
      const sort = req.query.sort as string | undefined;
      const order = req.query.order as 'asc' | 'desc' | undefined;
      const page = req.query.page ? parseInt(req.query.page as string, 10) : 1;
      const limit = req.query.limit ? parseInt(req.query.limit as string, 10) : 20;

      const result = await budgetService.listBudgets({
        clientId,
        search,
        status,
        period,
        sort,
        order,
        page,
        limit
      });
      return res.status(200).json(result);
    } catch (error: any) {
      return res.status(500).json({ error: error.message });
    }
  }

  public async batchUpdateStatus(req: Req, res: Res) {
    try {
      const { ids, status } = req.body;
      if (!Array.isArray(ids) || !ids.length || !status) {
        return res.status(400).json({ error: 'Os campos ids (array) e status são obrigatórios.' });
      }
      const result = await budgetService.batchUpdateStatus(ids, status);
      return res.status(200).json(result);
    } catch (error: any) {
      return res.status(500).json({ error: error.message });
    }
  }

  public async update(req: Req, res: Res) {
    try {
      const data = updateBudgetSchema.shape.body.parse(req.body);
      const budget = await budgetService.updateBudget(req.params.id as string, data);
      return res.status(200).json(budget);
    } catch (error: any) {
      if (error.errors) return res.status(400).json({ error: error.errors });
      if (error.message.includes("Apenas orçamentos em elaboração")) return res.status(403).json({ error: error.message });
      return res.status(statusDoErro(error, 500)).json({ error: error.message });
    }
  }

  public async updateItem(req: Req, res: Res) {
    try {
      const itemId = (req.params.itemId || req.params.id) as string;
      const result = await budgetService.updateBudgetItem(itemId, req.body || {});
      return res.status(200).json(result);
    } catch (error: any) {
      if (error.message.includes('ANTI-005')) return res.status(403).json({ error: error.message });
      if (error.message.includes('não encontrado')) return res.status(404).json({ error: error.message });
      return res.status(500).json({ error: error.message });
    }
  }

  public async updateStatus(req: Req, res: Res) {
    try {
      const data = updateBudgetStatusSchema.shape.body.parse(req.body);
      const budget = await budgetService.updateStatus(req.params.id as string, data);
      return res.status(200).json(budget);
    } catch (error: any) {
      if (error.errors) return res.status(400).json({ error: error.errors });
      return res.status(statusDoErro(error, 500)).json({ error: error.message });
    }
  }

  public async getPdf(req: Req, res: Res) {
    try {
      const budgetId = req.params.id as string;
      const budget = await budgetService.getBudget(budgetId);
      if (!budget) return res.status(404).json({ error: 'Orçamento não encontrado' });

      // Requisito de aprovação: exportação só é liberada depois que TODAS as
      // pendências de aprovação deste orçamento forem resolvidas (aprovadas ou
      // descartadas). Itens em "gerando" NÃO bloqueiam (tratados como indisponíveis).
      const { itemImageService } = await import('../budgetImages/itemImage.service');
      const pendings = await itemImageService.listPendings(budgetId);
      if (pendings.length > 0) {
        return res.status(409).json({
          error: 'Existem imagens pendentes de aprovação neste orçamento',
          pendings: pendings.map((p: any) => ({
            id: p.id,
            description: p.description,
            base_photo_url: p.base_photo_url,
            generated_image_url: p.generated_image_url,
          })),
        });
      }

      // PDFs em cache: se já foi gerado e orçamento está congelado,
      // baixa o arquivo (S3 ou local) e devolve o binário do PDF.
      if (budget.pdf_url && budget.status !== 'RASCUNHO') {
        const { storage } = await import('../../shared/storage');
        const file = await storage.getFile(budget.pdf_url);
        if (file && file.buffer.length > 0) {
          res.setHeader('Content-Type', 'application/pdf');
          res.setHeader('Content-Disposition', `inline; filename=orcamento_${budget.id.substring(0, 8)}.pdf`);
          return res.send(file.buffer);
        }
        // Cache indisponível (arquivo removido/erro de leitura) → regenera abaixo.
      }

      // Resolve a imagem de cada item (Fonte 2 aprovado → Fonte 1 → nenhuma).
      if (Array.isArray(budget.items)) {
        for (const item of budget.items) {
          const resolved = await itemImageService.resolvePdfImage(item);
          item._pdfImage = resolved;
        }
      }

      // Fetch company settings for PDF header/footer
      let company: any = {};
      try {
        const { configService } = await import('../config/config.service');
        company = await configService.getCompany() || {};
      } catch {
        // If config service is unavailable, proceed with defaults
      }

      // Geração síncrona: o frontend espera o binário do PDF na resposta.
      const pdfBuffer = await generateBudgetPdf(budget, { company });
      const budgetNum = budget.number ? String(budget.number).padStart(4, '0') : budget.id.substring(0, 8);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `inline; filename=orcamento_${budgetNum}.pdf`);
      res.send(pdfBuffer);

      // Persistência em segundo plano (best-effort) para que as próximas
      // requisições sejam servidas pelo cache (S3 ou disco local).
      this.persistPdf(budget, pdfBuffer).catch(() => {});
    } catch (error: any) {
      return res.status(500).json({ error: error.message });
    }
  }

  /** Salva o PDF gerado no storage e grava a URL no orçamento (falha silenciosa). */
  private async persistPdf(budget: any, pdfBuffer: Buffer): Promise<void> {
    if (budget.status === 'RASCUNHO') return;
    try {
      const { storage } = await import('../../shared/storage');
      const url = await storage.saveFile({
        buffer: pdfBuffer,
        originalname: `orcamento_${budget.id.substring(0, 8)}.pdf`,
        mimetype: 'application/pdf',
      }, 'pdfs');
      if (url) {
        await scoped('budgets').where('id', budget.id).update({
          pdf_url: url,
          updated_at: db.fn.now(),
        });
      }
    } catch {
      // Persistência é best-effort; se falhar, a geração síncrona segue funcionando.
    }
  }

  public async getPdfStatus(req: Req, res: Res) {
    try {
      const jobId = req.query.jobId as string;
      if (!pdfQueue || !jobId) {
        return res.status(400).json({ error: 'Fila indisponível ou jobId não informado' });
      }

      const job = await pdfQueue.getJob(jobId);
      // Job de outra empresa responde como job que não existe.
      if (!job || job.data?.companyId !== currentCompanyId()) {
        return res.status(404).json({ error: 'Job não encontrado' });
      }

      const state = await job.getState();
      
      if (state === 'completed') {
        const result = job.returnvalue;
        return res.status(200).json({ status: 'completed', url: result.pdfUrl });
      }
      
      if (state === 'failed') {
        return res.status(500).json({ status: 'failed', error: job.failedReason });
      }

      return res.status(200).json({ status: state });
    } catch (error: any) {
      return res.status(500).json({ error: error.message });
    }
  }

  public async approve(req: Req, res: Res) {
    try {
      const budgetId = req.params.id as string;
      const { due_date } = req.body || {}; // optional override from approval modal
      await budgetService.updateStatus(budgetId, { status: 'APROVADO_OS_GERADA' });
      const order = await ordersService.createOrderFromBudget(budgetId, due_date || null);
      logger.info(`Orçamento ${budgetId} aprovado com sucesso. OS #${order.number} criada.`);
      
      // Async pricing alert check
      pricingService.checkPricingAlerts().catch(() => {});

      return res.status(200).json({ status: 'APROVADO_OS_GERADA', order, order_id: order.id, id: order.id });
    } catch (error: any) {
      logger.error(`Erro ao aprovar orçamento ${req.params.id}:`, {
        budgetId: req.params.id,
        error: error?.message,
        stack: error?.stack
      });
      return res.status(statusDoErro(error, 500)).json({ error: error?.message || 'Erro ao aprovar orçamento' });
    }
  }
}

export const budgetController = new BudgetController();
