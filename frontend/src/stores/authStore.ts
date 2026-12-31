import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import axios from 'axios';
import { performRefresh } from '../services/api';

export interface User {
  id: string;
  name: string;
  email: string;
  role: string;
  teamMemberId?: string;
  /** Vem do login e do /me (etapa 1). */
  companyId?: string;
  /** Ainda com a senha temporária: precisa trocar antes de usar o sistema (etapa 5). */
  precisaTrocarSenha?: boolean;
}

interface AuthState {
  user: User | null;
  accessToken: string | null;
  isAuthenticated: boolean;
  isInitializing: boolean;
  setAuth: (user: User, accessToken: string) => void;
  setAccessToken: (accessToken: string) => void;
  setInitializing: (isInitializing: boolean) => void;
  logout: () => void;
  checkAuthSession: () => Promise<void>;
}

const API_URL = (import.meta as any).env?.VITE_API_URL || 'http://localhost:3000/api';

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      accessToken: null,
      isAuthenticated: false,
      isInitializing: true,

      setAuth: (user, accessToken) =>
        set({
          user,
          accessToken,
          isAuthenticated: true,
          isInitializing: false,
        }),

      setAccessToken: (accessToken) =>
        set((state) => ({
          accessToken,
          isAuthenticated: !!state.user && !!accessToken,
        })),

      setInitializing: (isInitializing) => set({ isInitializing }),

      logout: () => {
        try {
          axios.post(`${API_URL}/auth/logout`, {}, { withCredentials: true }).catch(() => {});
        } catch {}
        localStorage.removeItem('auth-storage');
        set({ user: null, accessToken: null, isAuthenticated: false, isInitializing: false });
      },

      checkAuthSession: async () => {
        const { user, accessToken, setAuth } = get();

        try {
          // Refresh the access token through the shared single-flight queue
          // (avoids racing with the API interceptor's own refresh)
          const newAccessToken = await performRefresh();
          if (newAccessToken) {
            // Fetch user info with the new token
            const meRes = await axios.get(`${API_URL}/auth/me`, {
              headers: { Authorization: `Bearer ${newAccessToken}` },
              withCredentials: true,
            });

            const updatedUser = meRes.data?.user || user;
            if (updatedUser) {
              setAuth(updatedUser, newAccessToken);
              return;
            }
          }
        } catch (err) {
          // If refresh fails (e.g. cookie expired or server unavailable)
          if (user && accessToken) {
            // If user data already exists in localStorage, keep session active
            set({ isInitializing: false });
            return;
          }
        }

        if (!user) {
          set({ user: null, accessToken: null, isAuthenticated: false, isInitializing: false });
        } else {
          set({ isInitializing: false });
        }
      },
    }),
    {
      name: 'auth-storage',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        user: state.user,
        accessToken: state.accessToken,
        isAuthenticated: state.isAuthenticated,
      }),
    }
  )
);
