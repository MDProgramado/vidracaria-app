import { api } from './api';
import { Client } from './clientService';

export interface BudgetItem {
  id?: string;
  item_type: 'VIDRO' | 'ACESSORIO' | 'MAO_DE_OBRA';
  product_id?: string | null;
  description: string;
  quantity: number;
  unit: string;
  unit_price: number;
  total_price: number;
  is_custom: boolean;
}

export interface Budget {
  id: string;
  number?: number;
  client_id: string;
  status: string;
  validity_days: number;
  payment_condition: string;
  discount_type?: 'PERCENT' | 'FIXED' | null;
  discount_value?: number | null;
  subtotal: number;
  total: number;
  obs?: string | null;
  created_at: string;
  client?: Client;
  items?: BudgetItem[];
}

export interface ParseResult {
  parsed: any;
  calculated: any;
  budget: Budget;
  items: BudgetItem[];
  ambiguous_fields: string[];
  warnings: string[];
}

export const budgetService = {
  parseText: async (client_id: string, text: string): Promise<ParseResult> => {
    const response = await api.post('/budgets/parse', { client_id, text });
    return response.data;
  },

  getAll: async (): Promise<Budget[]> => {
    const response = await api.get('/budgets');
    return response.data;
  },

  getByClient: async (clientId: string, limit = 5): Promise<Budget[]> => {
    const response = await api.get(`/budgets?client_id=${clientId}&limit=${limit}`);
    return response.data;
  },

  getById: async (id: string): Promise<Budget> => {
    const response = await api.get(`/budgets/${id}`);
    return response.data;
  },

  update: async (id: string, data: any): Promise<Budget> => {
    const response = await api.put(`/budgets/${id}`, data);
    return response.data;
  },

  updateStatus: async (id: string, status: string): Promise<Budget> => {
    const response = await api.put(`/budgets/${id}/status`, { status });
    return response.data;
  },

  approve: async (id: string): Promise<Budget> => {
    const response = await api.post(`/budgets/${id}/approve`);
    return response.data;
  },

  downloadPdf: async (id: string): Promise<void> => {
    const response = await api.get(`/budgets/${id}/pdf`, { responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([response.data]));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `orcamento_${id}.pdf`);
    document.body.appendChild(link);
    link.click();
    link.remove();
  }
};
