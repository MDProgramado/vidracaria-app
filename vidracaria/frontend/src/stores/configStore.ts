import { create } from 'zustand';
import { 
  configService, GlassPrice, Accessory, LaborPrice, 
  ProductTemplate, CompanySettings 
} from '../services/configService';

interface ConfigState {
  glassPrices: GlassPrice[];
  accessories: Accessory[];
  laborPrices: LaborPrice[];
  templates: ProductTemplate[];
  company: CompanySettings | null;
  parameters: Record<string, any>;
  
  isLoading: boolean;
  error: string | null;

  fetchGlassPrices: () => Promise<void>;
  fetchAccessories: () => Promise<void>;
  fetchLaborPrices: () => Promise<void>;
  fetchTemplates: () => Promise<void>;
  fetchCompany: () => Promise<void>;
  fetchParameters: () => Promise<void>;
}

export const useConfigStore = create<ConfigState>((set) => ({
  glassPrices: [],
  accessories: [],
  laborPrices: [],
  templates: [],
  company: null,
  parameters: {},
  isLoading: false,
  error: null,

  fetchGlassPrices: async () => {
    set({ isLoading: true, error: null });
    try {
      const data = await configService.getGlassPrices();
      set({ glassPrices: data, isLoading: false });
    } catch (e: any) {
      set({ error: e.message, isLoading: false });
    }
  },

  fetchAccessories: async () => {
    set({ isLoading: true, error: null });
    try {
      const data = await configService.getAccessories();
      set({ accessories: data, isLoading: false });
    } catch (e: any) {
      set({ error: e.message, isLoading: false });
    }
  },

  fetchLaborPrices: async () => {
    set({ isLoading: true, error: null });
    try {
      const data = await configService.getLaborPrices();
      set({ laborPrices: data, isLoading: false });
    } catch (e: any) {
      set({ error: e.message, isLoading: false });
    }
  },

  fetchTemplates: async () => {
    set({ isLoading: true, error: null });
    try {
      const data = await configService.getTemplates();
      set({ templates: data, isLoading: false });
    } catch (e: any) {
      set({ error: e.message, isLoading: false });
    }
  },

  fetchCompany: async () => {
    set({ isLoading: true, error: null });
    try {
      const data = await configService.getCompany();
      set({ company: data, isLoading: false });
    } catch (e: any) {
      set({ error: e.message, isLoading: false });
    }
  },

  fetchParameters: async () => {
    set({ isLoading: true, error: null });
    try {
      const data = await configService.getParameters();
      set({ parameters: data, isLoading: false });
    } catch (e: any) {
      set({ error: e.message, isLoading: false });
    }
  }
}));
