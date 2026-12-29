import { Request, Response } from 'express';
import { fiscalService } from './fiscal.service';
import {
  FiscalConfigSchema,
  CreateInvoiceSchema,
  TestCertificateSchema,
} from './fiscal.schema';

export const fiscalController = {
  // ─── Config ─────────────────────────────────────────────────────────────────

  async getConfig(req: Request, res: Response) {
    try {
      const config = await fiscalService.getFiscalConfig();
      // Inclui validação junto à config para o frontend saber o status de completude
      const validation = fiscalService.validateFiscalConfig(config);
      res.json({ config, validation });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async upsertConfig(req: Request, res: Response) {
    try {
      const data = FiscalConfigSchema.parse({ body: req.body }).body;
      const config = await fiscalService.upsertFiscalConfig(data);
      const validation = fiscalService.validateFiscalConfig(config);
      res.json({ config, validation });
    } catch (error: any) {
      res.status(400).json({ error: error.issues ? error.issues.map((i: any) => i.message).join('; ') : error.message });
    }
  },

  // ─── Certificado ────────────────────────────────────────────────────────────

  async testCertificate(req: Request, res: Response) {
    try {
      const { certificado_digital_path, certificado_password } = TestCertificateSchema.parse({ body: req.body }).body;

      const result = await fiscalService.testCertificate(
        certificado_digital_path,
        certificado_password
      );
      res.json(result);
    } catch (error: any) {
      res.status(400).json({ error: error.issues ? error.issues.map((i: any) => i.message).join('; ') : error.message });
    }
  },

  // ─── Upload do certificado digital ───────────────────────────────────────────

  async uploadCertificate(req: Request, res: Response) {
    try {
      const file = (req as any).file;
      if (!file) {
        return res.status(400).json({ error: 'Nenhum arquivo de certificado enviado.' });
      }

      const config = await fiscalService.saveCertificate(file);
      const validation = fiscalService.validateFiscalConfig(config);
      res.json({ config, validation });
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  },

  // ─── Invoices ───────────────────────────────────────────────────────────────

  async listInvoices(req: Request, res: Response) {
    try {
      const filters = {
        order_id: req.query.order_id as string | undefined,
        status: req.query.status as string | undefined,
        start: req.query.start as string | undefined,
        end: req.query.end as string | undefined,
      };
      const invoices = await fiscalService.listInvoices(filters);
      res.json(invoices);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },

  async createInvoice(req: Request, res: Response) {
    try {
      const { order_id, invoice_type } = CreateInvoiceSchema.parse({ body: req.body }).body;

      const invoice = await fiscalService.createInvoice(order_id, invoice_type);
      res.status(201).json(invoice);
    } catch (error: any) {
      if (error.issues) {
        return res.status(400).json({ error: error.issues.map((i: any) => i.message).join('; ') });
      }
      // OS de outra empresa (ou que não existe) dá 404 (seção 9)
      const statusCode = error.message === 'Ordem de Serviço não encontrada.' ? 404 : error.statusCode || 500;
      res.status(statusCode).json({
        error: error.message,
        missingFields: error.missingFields,
      });
    }
  },

  async cancelInvoice(req: Request, res: Response) {
    try {
      await fiscalService.cancelInvoice(String(req.params.id));
      res.json({ message: 'Nota fiscal cancelada com sucesso.' });
    } catch (error: any) {
      const status = error.message === 'Nota fiscal não encontrada.' ? 404 : 400;
      res.status(status).json({ error: error.message });
    }
  },

  // ─── Validação rápida (para o botão "Emitir Nota" no frontend) ──────────────

  async getValidationStatus(req: Request, res: Response) {
    try {
      const config = await fiscalService.getFiscalConfig();
      const validation = fiscalService.validateFiscalConfig(config);
      res.json(validation);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  },
};
