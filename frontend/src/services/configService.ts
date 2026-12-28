import { api } from './api';

export interface GlassPrice {
  id: string;
  name: string;
  category: string;
  thickness_mm: number;
  cost_price: number;
  sell_price: number;
}

export interface Accessory {
  id: string;
  name: string;
  category: string;
  unit: string;
  cost_price: number;
  sell_price: number;
}

export interface LaborPrice {
  id: string;
  name: string;
  charge_type: 'POR_M2' | 'POR_UNIDADE' | 'VALOR_FIXO' | 'POR_METRO_LINEAR';
  base_price: number;
}

export interface TemplateItem {
  id?: string;
  template_id?: string;
  item_type: 'VIDRO' | 'ACESSORIO' | 'MAO_DE_OBRA';
  product_id?: string;
  product_name?: string;
  quantity_type: 'FIXO' | 'METRO_LINEAR' | 'METRO_QUADRADO' | 'POR_FOLHA';
  quantity_value: number;
  is_required: boolean;
  sort_order: number;
}

export interface ProductTemplate {
  id: string;
  name: string;
  category: string;
  default_glass_id?: string;
  default_glass_name?: string;
  glass_editable: boolean;
  is_active: boolean;
  items?: TemplateItem[];
}

export interface CompanySettings {
  id?: string;
  name: string;
  cnpj?: string;
  phone?: string;
  email?: string;
  address?: string;
  logo_url?: string;
  pix_key?: string;
  pix_key_type?: 'cpf' | 'cnpj' | 'email' | 'telefone' | 'aleatoria';
  bank_name?: string;
  bank_agency?: string;
  bank_account?: string;
  bank_account_type?: 'corrente' | 'poupanca';
  payment_instructions?: string;
  default_payment_method?: 'PIX' | 'TRANSFERENCIA' | 'BOLETO';
  price_profile?: 'ECONOMICO' | 'PADRAO' | 'PREMIUM' | string;
  instagram?: string;
  owner_name?: string;
  owner_role?: string;
}

export const configService = {
  // GLASS
  getGlassPrices: async () => {
    const res = await api.get<GlassPrice[]>('/config/glass-prices');
    return res.data;
  },
  createGlassPrice: async (data: Omit<GlassPrice, 'id'>) => {
    const res = await api.post<GlassPrice>('/config/glass-prices', data);
    return res.data;
  },
  updateGlassPrice: async (id: string, data: Partial<GlassPrice>) => {
    const res = await api.put<GlassPrice>(`/config/glass-prices/${id}`, data);
    return res.data;
  },
  deleteGlassPrice: async (id: string) => {
    await api.delete(`/config/glass-prices/${id}`);
  },

  // ACCESSORIES
  getAccessories: async () => {
    const res = await api.get<Accessory[]>('/config/accessories');
    return res.data;
  },
  createAccessory: async (data: Omit<Accessory, 'id'>) => {
    const res = await api.post<Accessory>('/config/accessories', data);
    return res.data;
  },
  updateAccessory: async (id: string, data: Partial<Accessory>) => {
    const res = await api.put<Accessory>(`/config/accessories/${id}`, data);
    return res.data;
  },
  deleteAccessory: async (id: string) => {
    await api.delete(`/config/accessories/${id}`);
  },

  // LABOR
  getLaborPrices: async () => {
    const res = await api.get<LaborPrice[]>('/config/labor-prices');
    return res.data;
  },
  createLaborPrice: async (data: Omit<LaborPrice, 'id'>) => {
    const res = await api.post<LaborPrice>('/config/labor-prices', data);
    return res.data;
  },
  updateLaborPrice: async (id: string, data: Partial<LaborPrice>) => {
    const res = await api.put<LaborPrice>(`/config/labor-prices/${id}`, data);
    return res.data;
  },
  deleteLaborPrice: async (id: string) => {
    await api.delete(`/config/labor-prices/${id}`);
  },

  // TEMPLATES
  getTemplates: async () => {
    const res = await api.get<ProductTemplate[]>('/config/templates');
    return res.data;
  },
  createTemplate: async (data: Omit<ProductTemplate, 'id'>) => {
    const res = await api.post<ProductTemplate>('/config/templates', data);
    return res.data;
  },
  updateTemplate: async (id: string, data: Partial<ProductTemplate>) => {
    const res = await api.put<ProductTemplate>(`/config/templates/${id}`, data);
    return res.data;
  },
  deleteTemplate: async (id: string) => {
    await api.delete(`/config/templates/${id}`);
  },

  // COMPANY
  getCompany: async () => {
    const res = await api.get<CompanySettings>('/config/company');
    return res.data;
  },
  updateCompany: async (data: Partial<CompanySettings>) => {
    const res = await api.put<CompanySettings>('/config/company', data);
    return res.data;
  },

  // PARAMETERS
  getParameters: async () => {
    const res = await api.get<Record<string, any>>('/config/parameters');
    return res.data;
  },
  updateParameters: async (data: Record<string, any>) => {
    const res = await api.put('/config/parameters', data);
    return res.data;
  }
};

// ─── Fiscal ───────────────────────────────────────────────────────────────────

export interface FiscalConfig {
  id?: string;
  company_id?: string;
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

export interface FiscalValidation {
  isValid: boolean;
  missingFields: string[];
  message: string;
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
  client_name?: string;
  order_number?: number;
}

export interface CertificateTestResult {
  valid: boolean;
  expires_at: string | null;
  message: string;
}

export const fiscalService = {
  getConfig: async (): Promise<{ config: FiscalConfig | null; validation: FiscalValidation }> => {
    const res = await api.get('/fiscal/config');
    return res.data;
  },

  upsertConfig: async (data: Partial<FiscalConfig>): Promise<{ config: FiscalConfig; validation: FiscalValidation }> => {
    const res = await api.put('/fiscal/config', data);
    return res.data;
  },

  testCertificate: async (
    certificado_digital_path: string,
    certificado_password: string
  ): Promise<CertificateTestResult> => {
    const res = await api.post('/fiscal/config/test-certificate', {
      certificado_digital_path,
      certificado_password,
    });
    return res.data;
  },

  uploadCertificate: async (file: File): Promise<{ config: FiscalConfig | null; validation: FiscalValidation }> => {
    const formData = new FormData();
    formData.append('certificate', file);
    const res = await api.post('/fiscal/config/upload-certificate', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return res.data;
  },

  getValidationStatus: async (): Promise<FiscalValidation> => {
    const res = await api.get('/fiscal/config/validation');
    return res.data;
  },

  listInvoices: async (filters?: {
    order_id?: string;
    status?: string;
    start?: string;
    end?: string;
  }): Promise<FiscalInvoice[]> => {
    const res = await api.get('/fiscal/invoices', { params: filters });
    return res.data;
  },

  createInvoice: async (
    order_id: string,
    invoice_type: 'NFS-e' | 'NFe' | 'NFC-e'
  ): Promise<FiscalInvoice> => {
    const res = await api.post('/fiscal/invoices', { order_id, invoice_type });
    return res.data;
  },

  cancelInvoice: async (id: string): Promise<void> => {
    await api.delete(`/fiscal/invoices/${id}`);
  },
};

