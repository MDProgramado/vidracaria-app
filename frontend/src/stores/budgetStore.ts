import { create } from 'zustand';
import { budgetService, Budget, ParseResult } from '../services/budgetService';

interface BudgetState {
  budgets: Budget[];
  currentBudget: Budget | null;
  parseResult: ParseResult | null;
  isLoading: boolean;
  error: string | null;
  
  fetchBudgets: () => Promise<void>;
  fetchBudget: (id: string) => Promise<void>;
  generateBudget: (clientId: string, text: string, templateId?: string | null, exampleId?: string | null) => Promise<string | null>;
  updateBudget: (id: string, data: any) => Promise<void>;
  updateStatus: (id: string, status: string) => Promise<void>;
  deleteBudget: (id: string) => Promise<void>;
  clearCurrent: () => void;
}

export const useBudgetStore = create<BudgetState>((set, get) => ({
  budgets: [],
  currentBudget: null,
  parseResult: null,
  isLoading: false,
  error: null,

  fetchBudgets: async () => {
    set({ isLoading: true, error: null });
    try {
      const budgets = await budgetService.getAll();
      set({ budgets, isLoading: false });
    } catch (error: any) {
      set({ error: error.message, isLoading: false });
    }
  },

  fetchBudget: async (id: string) => {
    set({ isLoading: true, error: null });
    try {
      const budget = await budgetService.getById(id);
      set({ currentBudget: budget, isLoading: false });
    } catch (error: any) {
      set({ error: error.message, isLoading: false });
    }
  },

  generateBudget: async (clientId: string, text: string, templateId?: string | null, exampleId?: string | null) => {
    set({ isLoading: true, error: null, parseResult: null });
    try {
      const result = await budgetService.parseText(clientId, text, templateId, exampleId);
      set({ parseResult: result, currentBudget: result.budget, isLoading: false });
      return result.budget.id;
    } catch (error: any) {
      let msg = error.response?.data?.error || error.message;
      if (Array.isArray(msg)) msg = msg.map((m: any) => m.message).join(', ');
      set({ error: msg, isLoading: false });
      return null;
    }
  },

  updateBudget: async (id: string, data: any) => {
    set({ isLoading: true, error: null });
    try {
      const updated = await budgetService.update(id, data);
      set({ currentBudget: { ...get().currentBudget!, ...updated }, isLoading: false });
    } catch (error: any) {
      let msg = error.response?.data?.error || error.message;
      set({ error: msg, isLoading: false });
      throw error;
    }
  },

  updateStatus: async (id: string, status: string) => {
    set({ isLoading: true, error: null });
    try {
      const updated = await budgetService.updateStatus(id, status);
      set({ currentBudget: { ...get().currentBudget!, status: updated.status }, isLoading: false });
    } catch (error: any) {
      set({ error: error.message, isLoading: false });
    }
  },

  deleteBudget: async (id: string) => {
    set({ isLoading: true, error: null });
    try {
      await budgetService.delete(id);
      set({
        budgets: get().budgets.filter(b => b.id !== id),
        currentBudget: get().currentBudget?.id === id ? null : get().currentBudget,
        isLoading: false
      });
    } catch (error: any) {
      set({ error: error.message, isLoading: false });
      throw error;
    }
  },

  clearCurrent: () => {
    set({ currentBudget: null, parseResult: null, error: null });
  }
}));
