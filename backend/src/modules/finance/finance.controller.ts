import { Request, Response } from 'express';
import { financeService } from './finance.service';
import { generateFinanceReportPdf } from './financeReportPdf';
import { generateFinanceExcel } from './excelGenerator';
import { scoped } from '../../shared/companyScope';

/** "Não encontrado" vira 404; o resto usa o status padrão da rota. */
function statusDoErro(error: any, padrao: number): number {
  return /^Ordem de [Ss]erviço não encontrada/.test(error?.message || '') ? 404 : padrao;
}

export const financeController = {
  async getReceivables(req: Request, res: Response) {
    try {
      const filters = {
        status: req.query.status as string,
        start: req.query.start as string,
        end: req.query.end as string,
        search: req.query.search as string
      };
      const data = await financeService.getReceivables(filters);
      res.json(data);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async getSummary(req: Request, res: Response) {
    try {
      const summary = await financeService.getSummary();
      res.json(summary);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async getHistory(req: Request, res: Response) {
    try {
      const filters = {
        period: req.query.period as string,
        type: req.query.type as string,
        start: req.query.start as string,
        end: req.query.end as string,
        client_id: req.query.client_id as string,
        page: req.query.page ? parseInt(req.query.page as string) : 1,
        limit: req.query.limit ? parseInt(req.query.limit as string) : 50
      };
      const data = await financeService.getHistory(filters);
      res.json(data);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async getOverview(req: Request, res: Response) {
    try {
      const overview = await financeService.getOverview();
      res.json(overview);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async registerPayment(req: Request, res: Response) {
    try {
      const result = await financeService.registerPayment(req.body);
      res.status(201).json(result);
    } catch (error: any) {
      if (error.name === 'ZodError') {
        res.status(400).json({ error: error.errors });
      } else {
        res.status(statusDoErro(error, 400)).json({ error: error.message });
      }
    }
  },

  async sendBill(req: Request, res: Response) {
    try {
      const result = await financeService.sendBill(req.params.orderId as string);
      res.json(result);
    } catch (error: any) {
      res.status(statusDoErro(error, 400)).json({ error: error.message });
    }
  },

  async getPaidAccounts(req: Request, res: Response) {
    try {
      const filters = {
        start: req.query.start as string,
        end: req.query.end as string,
        search: req.query.search as string
      };
      const data = await financeService.getPaidAccounts(filters);
      res.json(data);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  // ── PARTE A: Gerar Relatório em PDF ─────────────────────────────────────────
  async generateReportPdf(req: Request, res: Response) {
    try {
      const { period = 'all', status = 'all', startDate, endDate } = req.body;

      // Fetch receivables with same logic as getReceivables
      const filters: any = {};
      if (startDate) filters.start = startDate;
      if (endDate)   filters.end   = endDate;

      let receivables = await financeService.getReceivables(filters);

      // Apply period filter (on due_date)
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      if (period === 'this_month') {
        const startMonth = new Date(today.getFullYear(), today.getMonth(), 1);
        receivables = receivables.filter(r => {
          const d = r.due_date ? new Date(r.due_date) : null;
          return d && d >= startMonth;
        });
      } else if (period === 'last_month') {
        const s = new Date(today.getFullYear(), today.getMonth() - 1, 1);
        const e = new Date(today.getFullYear(), today.getMonth(), 0, 23, 59, 59);
        receivables = receivables.filter(r => {
          const d = r.due_date ? new Date(r.due_date) : null;
          return d && d >= s && d <= e;
        });
      }

      // Apply status filter
      if (status === 'pending') {
        receivables = receivables.filter(r => r.balance > 0);
      } else if (status === 'overdue') {
        receivables = receivables.filter(r => r.payment_status === 'VENCIDO');
      } else if (status === 'paid') {
        receivables = receivables.filter(r => r.balance <= 0);
      }

      // Compute summary for the filtered set
      const totalOpen     = receivables.filter(r => r.balance > 0).reduce((s, r) => s + r.balance, 0);
      const totalOverdue  = receivables.filter(r => r.payment_status === 'VENCIDO').reduce((s, r) => s + r.balance, 0);
      const totalReceived = receivables.reduce((s, r) => s + (r.total_paid || 0), 0);

      // Load company settings
      let company: any = {};
      try {
        const companyQuery = scoped('company_settings') as any;
        company = await companyQuery.first().catch(() => null) || {};
      } catch { /* ignore */ }

      const pdfBuffer = await generateFinanceReportPdf({
        receivables,
        summary: {
          total_open:     totalOpen,
          total_overdue:  totalOverdue,
          total_received: totalReceived,
        },
        filters: { period, status },
        company,
      });

      const filename = `relatorio_financeiro_${new Date().toISOString().slice(0, 10)}.pdf`;
      res.set({
        'Content-Type':        'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length':      pdfBuffer.length,
      });
      res.send(pdfBuffer);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  // ── PARTE B: Gerar Relatório em Excel ───────────────────────────────────────
  async generateReportExcel(req: Request, res: Response) {
    try {
      const { period = 'all', status = 'all', startDate, endDate } = req.body;

      const filters: any = {};
      if (startDate) filters.start = startDate;
      if (endDate)   filters.end   = endDate;

      let receivables = await financeService.getReceivables(filters);

      const today = new Date();
      today.setHours(0, 0, 0, 0);

      if (period === 'this_month') {
        const startMonth = new Date(today.getFullYear(), today.getMonth(), 1);
        receivables = receivables.filter(r => {
          const d = r.due_date ? new Date(r.due_date) : null;
          return d && d >= startMonth;
        });
      } else if (period === 'last_month') {
        const s = new Date(today.getFullYear(), today.getMonth() - 1, 1);
        const e = new Date(today.getFullYear(), today.getMonth(), 0, 23, 59, 59);
        receivables = receivables.filter(r => {
          const d = r.due_date ? new Date(r.due_date) : null;
          return d && d >= s && d <= e;
        });
      }

      if (status === 'pending') {
        receivables = receivables.filter(r => r.balance > 0);
      } else if (status === 'overdue') {
        receivables = receivables.filter(r => r.payment_status === 'VENCIDO');
      } else if (status === 'paid') {
        receivables = receivables.filter(r => r.balance <= 0);
      }

      const excelBuffer = await generateFinanceExcel(receivables, { period, status });

      const filename = `relatorio_financeiro_${new Date().toISOString().slice(0, 10)}.xlsx`;
      res.set({
        'Content-Type':        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Content-Length':      excelBuffer.length,
      });
      res.send(excelBuffer);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },
};
