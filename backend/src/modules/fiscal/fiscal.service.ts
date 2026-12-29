import db from '../../config/database';
import { logger } from '../../shared/logger';
import { storage } from '../../shared/storage';
import { scoped, withCompany } from '../../shared/companyScope';

// ─── Types ────────────────────────────────────────────────────────────────────

export interface FiscalConfig {
  id?: string;
  /** Linha de company_settings desta configuração. */
  company_settings_id?: string | null;
  regime_tributario?: 'MEI' | 'SIMPLES' | 'PRESUMIDO' | 'REAL' | null;
  ambiente?: 'homologacao' | 'producao';
  certificado_digital_path?: string | null;
  certificado_password?: string | null;
  natureza_operacao?: string | null;
  cfop_default?: string | null;
  cst_csosn?: string | null;
  ncm_vidro?: string | null;
  ncm_box?: string | null;
  ncm_acessorios?: string | null;
  cest?: string | null;
  origem_mercadoria?: string | null;
  rps_serie?: string | null;
  rps_lote?: number | null;
  created_at?: string;
  updated_at?: string;
}

export interface FiscalInvoice {
  id: string;
  order_id?: string | null;
  invoice_type: 'NFS-e' | 'NFe' | 'NFC-e';
  invoice_number?: string | null;
  invoice_series?: string | null;
  status: 'PENDENTE' | 'EMITIDA' | 'CANCELADA' | 'REJEITADA';
  xml_url?: string | null;
  danfe_url?: string | null;
  valor_total?: number | null;
  valor_impostos?: number | null;
  error_message?: string | null;
  issued_at?: string | null;
  created_at: string;
  updated_at: string;
  deleted_at?: string | null;
  // Joined fields
  client_name?: string;
  order_number?: number;
}

export interface FiscalValidationResult {
  isValid: boolean;
  missingFields: string[];
  message: string;
}

export interface CertificateTestResult {
  valid: boolean;
  expires_at: string | null;
  message: string;
}

// ─── Campos obrigatórios para emissão ─────────────────────────────────────────

const REQUIRED_FISCAL_FIELDS: Array<{ key: keyof FiscalConfig; label: string }> = [
  { key: 'regime_tributario', label: 'Regime Tributário' },
  { key: 'ambiente', label: 'Ambiente de Emissão' },
  { key: 'natureza_operacao', label: 'Natureza da Operação' },
  { key: 'cfop_default', label: 'CFOP Padrão' },
  { key: 'ncm_vidro', label: 'NCM Vidro' },
];

// ─── Service ──────────────────────────────────────────────────────────────────

export const fiscalService = {
  // ─── Config ─────────────────────────────────────────────────────────────────

  async getFiscalConfig(): Promise<FiscalConfig | null> {
    // Só a configuração da empresa de quem está logado (tem caminho e senha do certificado).
    const config = await scoped('fiscal_config').first();
    return config || null;
  },

  async upsertFiscalConfig(data: Partial<FiscalConfig>): Promise<FiscalConfig> {
    const existing = await scoped('fiscal_config').first();

    const payload: Partial<FiscalConfig> = {
      ...data,
      updated_at: new Date().toISOString(),
    };

    if (existing) {
      await scoped('fiscal_config').where('id', existing.id).update(payload);
      const updated = await scoped('fiscal_config').where('id', existing.id).first();
      logger.info('[fiscal] Config fiscal atualizada', { id: existing.id });
      return updated;
    }

    // Liga a configuração à linha de company_settings da mesma empresa
    const company = await scoped('company_settings').first('id');
    const newRecord: Partial<FiscalConfig> = {
      ...payload,
      company_settings_id: company?.id || null,
    };

    const [inserted] = await db('fiscal_config').insert(withCompany(newRecord)).returning('*');
    logger.info('[fiscal] Config fiscal criada', { id: inserted.id });
    return inserted;
  },

  // ─── Validação ──────────────────────────────────────────────────────────────

  validateFiscalConfig(config: FiscalConfig | null): FiscalValidationResult {
    if (!config) {
      return {
        isValid: false,
        missingFields: REQUIRED_FISCAL_FIELDS.map((f) => f.label),
        message: 'Configuração fiscal não encontrada. Configure em Configurações > Fiscal.',
      };
    }

    const missingFields = REQUIRED_FISCAL_FIELDS.filter(
      (f) => !config[f.key] || String(config[f.key]).trim() === ''
    ).map((f) => f.label);

    return {
      isValid: missingFields.length === 0,
      missingFields,
      message:
        missingFields.length === 0
          ? 'Configuração fiscal completa.'
          : `Configure os dados fiscais antes de emitir: ${missingFields.join(', ')}. Acesse Configurações > Fiscal.`,
    };
  },

  // ─── Teste de Certificado (stub) ─────────────────────────────────────────────

  async testCertificate(
    certificado_digital_path: string,
    certificado_password: string
  ): Promise<CertificateTestResult> {
    // Stub: valida apenas se os campos foram fornecidos.
    // Integração com leitura do .pfx será feita quando a API externa for integrada.
    logger.info('[fiscal] Teste de certificado (stub)', { certificado_digital_path });

    if (!certificado_digital_path || !certificado_password) {
      return {
        valid: false,
        expires_at: null,
        message: 'Caminho do certificado e senha são obrigatórios.',
      };
    }

    if (!certificado_digital_path.match(/\.(pfx|p12)$/i)) {
      return {
        valid: false,
        expires_at: null,
        message: 'O certificado deve ser um arquivo .pfx ou .p12.',
      };
    }

    // Stub de sucesso — em produção, ler e validar o .pfx com node-forge
    const stubExpiresAt = new Date();
    stubExpiresAt.setFullYear(stubExpiresAt.getFullYear() + 1);

    return {
      valid: true,
      expires_at: stubExpiresAt.toISOString(),
      message: `Certificado verificado (modo stub). Validade simulada até ${stubExpiresAt.toLocaleDateString('pt-BR')}.`,
    };
  },

  // ─── Upload do certificado digital ───────────────────────────────────────────

  async saveCertificate(file: any): Promise<FiscalConfig | null> {
    if (!file) throw new Error('Nenhum arquivo de certificado enviado.');

    const originalName: string = file.originalname || 'certificado.pfx';
    const ext = originalName.toLowerCase().endsWith('.p12') ? '.p12' : '.pfx';
    const filename = `certificado_${Date.now()}${ext}`;

    const certPath = await storage.saveFile({
      buffer: file.buffer,
      originalname: filename,
      mimetype: file.mimetype || 'application/x-pkcs12',
    });

    const existing = await scoped('fiscal_config').first();
    const payload: Partial<FiscalConfig> = {
      certificado_digital_path: certPath,
      updated_at: new Date().toISOString(),
    };

    let config: FiscalConfig;
    if (existing) {
      await scoped('fiscal_config').where('id', existing.id).update(payload);
      const updated = await scoped('fiscal_config').where('id', existing.id).first();
      config = updated || existing;
    } else {
      const company = await scoped('company_settings').first('id');
      const [inserted] = await db('fiscal_config')
        .insert(withCompany({
          ...payload,
          company_settings_id: company?.id || null,
        }))
        .returning('*');
      config = inserted;
    }

    logger.info('[fiscal] Certificado digital salvo', { path: certPath });
    return config;
  },

  // ─── Invoices ───────────────────────────────────────────────────────────────

  async listInvoices(filters: {
    order_id?: string;
    status?: string;
    start?: string;
    end?: string;
  }): Promise<FiscalInvoice[]> {
    let query = scoped('fiscal_invoices')
      .leftJoin('work_orders', 'fiscal_invoices.order_id', 'work_orders.id')
      .leftJoin('budgets', 'work_orders.budget_id', 'budgets.id')
      .leftJoin('clients', 'budgets.client_id', 'clients.id')
      .whereNull('fiscal_invoices.deleted_at')
      .select(
        'fiscal_invoices.*',
        'clients.name as client_name',
        'work_orders.number as order_number'
      )
      .orderBy('fiscal_invoices.created_at', 'desc');

    if (filters.order_id) {
      query = query.where('fiscal_invoices.order_id', filters.order_id);
    }
    if (filters.status) {
      query = query.where('fiscal_invoices.status', filters.status);
    }
    if (filters.start) {
      query = query.where('fiscal_invoices.created_at', '>=', filters.start);
    }
    if (filters.end) {
      query = query.where('fiscal_invoices.created_at', '<=', filters.end);
    }

    return query;
  },

  async getInvoiceByOrder(orderId: string): Promise<FiscalInvoice | null> {
    const invoice = await scoped('fiscal_invoices')
      .where('order_id', orderId)
      .whereNull('deleted_at')
      .orderBy('created_at', 'desc')
      .first();
    return invoice || null;
  },

  async createInvoice(
    orderId: string,
    invoiceType: 'NFS-e' | 'NFe' | 'NFC-e'
  ): Promise<FiscalInvoice> {
    // 1) Verificar se a OS existe
    // A OS precisa ser da empresa de quem está logado
    const order = await scoped('work_orders')
      .join('budgets', 'work_orders.budget_id', 'budgets.id')
      .join('clients', 'budgets.client_id', 'clients.id')
      .where('work_orders.id', orderId)
      .select(
        'work_orders.id',
        'work_orders.number',
        'budgets.total',
        'clients.cpf_cnpj',
        'clients.name as client_name'
      )
      .first();

    if (!order) {
      throw new Error('Ordem de Serviço não encontrada.');
    }

    // 2) Validar fiscal_config
    const fiscalConfig = await this.getFiscalConfig();
    const validation = this.validateFiscalConfig(fiscalConfig);
    if (!validation.isValid) {
      const err: any = new Error(validation.message);
      err.statusCode = 422;
      err.missingFields = validation.missingFields;
      throw err;
    }

    // 3) Validar CNPJ da empresa
    const company = await scoped('company_settings').first('cnpj', 'name');
    if (!company?.cnpj) {
      const err: any = new Error(
        'CNPJ da empresa não cadastrado. Configure em Configurações > Dados da Empresa.'
      );
      err.statusCode = 422;
      throw err;
    }

    // 4) Validar CPF/CNPJ do cliente
    const clientDoc: string = order.cpf_cnpj || '';
    if (!clientDoc.trim()) {
      const err: any = new Error(
        'CPF/CNPJ do cliente não cadastrado. Edite o cadastro do cliente antes de emitir a nota.'
      );
      err.statusCode = 422;
      throw err;
    }

    // 5) Criar a nota em status PENDENTE
    const [invoice] = await db('fiscal_invoices')
      .insert(withCompany({
        order_id: orderId,
        invoice_type: invoiceType,
        status: 'PENDENTE',
        valor_total: order.total || 0,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      }))
      .returning('*');

    logger.info('[fiscal] Nota fiscal criada', {
      id: invoice.id,
      orderId,
      invoiceType,
      status: 'PENDENTE',
    });

    return invoice;
  },

  async cancelInvoice(invoiceId: string): Promise<void> {
    const invoice = await scoped('fiscal_invoices')
      .where('id', invoiceId)
      .whereNull('deleted_at')
      .first();

    if (!invoice) {
      throw new Error('Nota fiscal não encontrada.');
    }

    if (invoice.status === 'CANCELADA') {
      throw new Error('Nota já está cancelada.');
    }

    if (invoice.status === 'EMITIDA') {
      // Em produção, isso exigiria cancelamento junto ao provedor
      // Por ora, apenas muda o status local
      await scoped('fiscal_invoices').where('id', invoiceId).update({
        status: 'CANCELADA',
        updated_at: new Date().toISOString(),
        deleted_at: new Date().toISOString(),
      });
    } else {
      await scoped('fiscal_invoices').where('id', invoiceId).update({
        status: 'CANCELADA',
        updated_at: new Date().toISOString(),
        deleted_at: new Date().toISOString(),
      });
    }

    logger.info('[fiscal] Nota fiscal cancelada (soft delete)', { invoiceId });
  },
};
