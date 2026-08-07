import { Request as Req, Response as Res } from 'express';
import { budgetService } from './budgets.service';
import { generateBudgetPdf } from './pdfGenerator';
import { parseBudgetSchema, updateBudgetSchema, updateBudgetStatusSchema } from './budgets.schema';
import { pdfQueue } from '../../config/queue';
import { ordersService } from '../orders/orders.service';

export class BudgetController {
  
  public async parse(req: Req, res: Res) {
    try {
      const { client_id, text } = parseBudgetSchema.shape.body.parse(req.body);
      const result = await budgetService.parseAndCreate(client_id, text);
      return res.status(200).json(result);
    } catch (error: any) {
      if (error.errors) return res.status(400).json({ error: error.errors });
      return res.status(500).json({ error: error.message });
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
      const limit = req.query.limit ? parseInt(req.query.limit as string) : undefined;
      const budgets = await budgetService.listBudgets(clientId, limit);
      return res.status(200).json(budgets);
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
      return res.status(500).json({ error: error.message });
    }
  }

  public async getPdf(req: Req, res: Res) {
    try {
      const budgetId = req.params.id as string;
      const budget = await budgetService.getBudget(budgetId);
      if (!budget) return res.status(404).json({ error: 'Orçamento não encontrado' });
      
      // PDFs em cache: se já foi gerado e orçamento está congelado
      if (budget.pdf_url && (budget.status !== 'RASCUNHO')) {
        return res.status(200).json({ status: 'completed', url: budget.pdf_url });
      }

      if (pdfQueue) {
        const job = await pdfQueue.add({ budgetId });
        return res.status(202).json({ jobId: job.id, status: 'queued', estimatedTime: '10s' });
      }

      // Fetch company settings for PDF header/footer
      let company: any = {};
      try {
        const { configService } = await import('../config/config.service');
        company = await configService.getCompany() || {};
      } catch {
        // If config service is unavailable, proceed with defaults
      }

      // Fallback síncrono
      const pdfBuffer = await generateBudgetPdf(budget, { company });
      const budgetNum = budget.number ? String(budget.number).padStart(4, '0') : budget.id.substring(0, 8);
      res.setHeader('Content-Type', 'application/pdf');
      res.setHeader('Content-Disposition', `inline; filename=orcamento_${budgetNum}.pdf`);
      return res.send(pdfBuffer);
    } catch (error: any) {
      return res.status(500).json({ error: error.message });
    }
  }

  public async getPdfStatus(req: Req, res: Res) {
    try {
      const jobId = req.query.jobId as string;
      if (!pdfQueue || !jobId) {
        return res.status(400).json({ error: 'Fila indisponível ou jobId não informado' });
      }

      const job = await pdfQueue.getJob(jobId);
      if (!job) {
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
      await budgetService.updateStatus(req.params.id as string, { status: 'APROVADO_OS_GERADA' });
      const order = await ordersService.createOrderFromBudget(req.params.id as string);
      return res.status(200).json({ status: 'APROVADO_OS_GERADA', order, order_id: order.id, id: order.id });
    } catch (error: any) {
      return res.status(500).json({ error: error.message });
    }
  }
}

export const budgetController = new BudgetController();
