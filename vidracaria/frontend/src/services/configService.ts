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
