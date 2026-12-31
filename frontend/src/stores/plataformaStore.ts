import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';

export interface AdminDaPlataforma {
  id: string;
  name: string;
  email: string;
}

interface PlataformaState {
  token: string | null;
  admin: AdminDaPlataforma | null;
  entrar: (token: string, admin: AdminDaPlataforma) => void;
  sair: () => void;
}

/**
 * A sessão do painel da plataforma (etapa 5). Fica no sessionStorage:
 * fechar a aba sai do painel. Não se mistura com a sessão das empresas.
 */
export const usePlataformaStore = create<PlataformaState>()(
  persist(
    (set) => ({
      token: null,
      admin: null,
      entrar: (token, admin) => set({ token, admin }),
      sair: () => set({ token: null, admin: null }),
    }),
    {
      name: 'plataforma',
      storage: createJSONStorage(() => sessionStorage),
      partialize: (state) => ({ token: state.token, admin: state.admin }),
    },
  ),
);
