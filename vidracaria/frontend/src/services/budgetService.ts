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
  ai_suggested?: boolean;
  ai_confidence?: 'high' | 'medium' | 'low' | null;
  ai_log_id?: string | null;
  category?: string | null;
  image_gen_status?: 'sem_geracao' | 'gerando' | 'pendente_aprovacao' | 'aprovado' | 'descartado' | 'erro_geracao';
  base_photo_url?: string | null;
  generated_image_url?: string | null;
  image_gen_error?: string | null;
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
  parseText: async (client_id: string, text: string, template_id?: string | null, example_id?: string | null): Promise<ParseResult> => {
    const response = await api.post('/budgets/parse', { client_id, text, template_id, example_id });
    return response.data;
  },

  getAll: async (): Promise<Budget[]> => {
    const response = await api.get('/budgets');
    return Array.isArray(response.data) ? response.data : (response.data?.data || []);
  },

  getByClient: async (clientId: string, limit = 5): Promise<Budget[]> => {
    const response = await api.get(`/budgets?client_id=${clientId}&limit=${limit}`);
    return Array.isArray(response.data) ? response.data : (response.data?.data || []);
  },

  getById: async (id: string): Promise<Budget> => {
    const response = await api.get(`/budgets/${id}`);
    return response.data;
  },

  updateItem: async (itemId: string, data: { unit_price?: number; quantity?: number; ai_suggested?: boolean }): Promise<BudgetItem> => {
    const response = await api.put(`/budget-items/${itemId}`, data);
    return response.data;
  },

  sendAIFeedback: async (payload: {
    log_id: string;
    item_id: string;
    feedback_type: 'accepted' | 'adjusted' | 'rejected';
    final_price: number;
  }): Promise<{ success: boolean }> => {
    const response = await api.post('/ai/feedback', payload);
    return response.data;
  },

  getAIPerformance: async (): Promise<{
    total_interacoes: number;
    taxa_aceitacao: number;
    erro_medio_geral: number;
    erro_medio_por_produto: Array<{
      chave: string;
      descricao: string;
      erroMedio: number;
      vezes: number;
    }>;
    por_feedback: Record<string, number>;
    confianca_media: string;
  }> => {
    const response = await api.get('/ai/performance');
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

  approve: async (id: string, dueDate?: string): Promise<Budget> => {
    const response = await api.post(`/budgets/${id}/approve`, { due_date: dueDate || undefined });
    return response.data;
  },

  delete: async (id: string): Promise<{ success: boolean }> => {
    const response = await api.delete(`/budgets/${id}`);
    return response.data;
  },

  openPdf: async (id: string): Promise<void> => {
    const response = await api.get(`/budgets/${id}/pdf`, { responseType: 'blob' });
    const blob = new Blob([response.data], { type: 'application/pdf' });
    const url = window.URL.createObjectURL(blob);
    window.open(url, '_blank');
  },

  downloadPdf: async (id: string): Promise<void> => {
    const response = await api.get(`/budgets/${id}/pdf`, { responseType: 'blob' });
    const url = window.URL.createObjectURL(new Blob([response.data], { type: 'application/pdf' }));
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `orcamento_${id.substring(0, 8)}.pdf`);
    document.body.appendChild(link);
    link.click();
    link.remove();
  }
};
