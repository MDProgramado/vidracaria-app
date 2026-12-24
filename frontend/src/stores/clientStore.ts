import { create } from 'zustand';
import { clientService, Client, ClientDetails } from '../services/clientService';

interface ClientState {
  clients: Client[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  isLoading: boolean;
  error: string | null;
  currentClient: ClientDetails | null;

  fetchClients: (params?: { search?: string; type?: string; status?: string; page?: number; limit?: number }) => Promise<void>;
  fetchClientById: (id: string) => Promise<void>;
  createClient: (data: Partial<Client> & { privacy_accepted?: boolean }) => Promise<Client>;
  updateClient: (id: string, data: Partial<Client>) => Promise<Client>;
  deleteClient: (id: string) => Promise<void>;
  clearCurrentClient: () => void;
}

export const useClientStore = create<ClientState>((set, get) => ({
  clients: [],
  total: 0,
  page: 1,
  limit: 10,
  totalPages: 0,
  isLoading: false,
  error: null,
  currentClient: null,

  fetchClients: async (params) => {
    set({ isLoading: true, error: null });
    try {
      const response = await clientService.getClients(params);
      set({ 
        clients: response.data,
        total: response.meta.total,
        page: response.meta.page,
        limit: response.meta.limit,
        totalPages: response.meta.totalPages,
        isLoading: false 
      });
    } catch (error: any) {
      set({ error: error.message || 'Erro ao carregar clientes', isLoading: false });
    }
  },

  fetchClientById: async (id) => {
    set({ isLoading: true, error: null });
    try {
      const client = await clientService.getClientById(id);
      set({ currentClient: client, isLoading: false });
    } catch (error: any) {
      set({ error: error.message || 'Erro ao carregar cliente', isLoading: false });
    }
  },

  createClient: async (data) => {
    set({ isLoading: true, error: null });
    try {
      const newClient = await clientService.createClient(data);
      // Opcional: Atualizar lista chamando fetchClients novamente ou apenas adicionar ao store
      // await get().fetchClients({ page: 1, limit: get().limit }); 
      set({ isLoading: false });
      return newClient;
    } catch (error: any) {
      set({ error: error.response?.data?.error || error.message || 'Erro ao criar cliente', isLoading: false });
      throw error;
    }
  },

  updateClient: async (id, data) => {
    set({ isLoading: true, error: null });
    try {
      const updatedClient = await clientService.updateClient(id, data);
      
      // Update in list and currentClient if matching
      const current = get().currentClient;
      if (current && current.id === id) {
        set({ currentClient: { ...current, ...updatedClient } });
      }

      set((state) => ({
        clients: state.clients.map(c => c.id === id ? { ...c, ...updatedClient } : c),
        isLoading: false
      }));

      return updatedClient;
    } catch (error: any) {
      set({ error: error.response?.data?.error || error.message || 'Erro ao atualizar cliente', isLoading: false });
      throw error;
    }
  },

  deleteClient: async (id) => {
    set({ isLoading: true, error: null });
    try {
      await clientService.deleteClient(id);
      set((state) => ({
        clients: state.clients.filter(c => c.id !== id),
        total: state.total - 1,
        isLoading: false
      }));
    } catch (error: any) {
      set({ error: error.message || 'Erro ao excluir cliente', isLoading: false });
      throw error;
    }
  },

  clearCurrentClient: () => set({ currentClient: null }),
}));
