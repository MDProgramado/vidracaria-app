import axios from 'axios';
import { useAuthStore } from '../stores/authStore';
import { ehEmpresaBloqueada } from './empresaBloqueada';
import { irPara } from './navegacao';

const API_URL = '/api';

export const api = axios.create({
  baseURL: API_URL,
  withCredentials: true, // Necessary to send/receive cookies
});

// Request interceptor: attach token
api.interceptors.request.use(
  (config) => {
    const accessToken = useAuthStore.getState().accessToken;
    if (accessToken) {
      config.headers.Authorization = `Bearer ${accessToken}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Shared refresh queue: coordinates ALL token refreshes (interceptor + checkAuthSession)
// so a session is never refreshed by multiple concurrent callers.
let isRefreshing = false;
let failedQueue: Array<{ resolve: (value?: unknown) => void; reject: (reason?: any) => void }> = [];

const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

/**
 * Refreshes the access token using the httpOnly refresh cookie.
 * If a refresh is already in flight, waits for it and returns its token,
 * avoiding concurrent token rotations.
 *
 * On failure it rejects (the caller decides whether to log out).
 */
export function performRefresh(options: { onExpired?: (error: unknown) => void } = {}): Promise<string> {
  if (isRefreshing) {
    return new Promise((resolve, reject) => {
      failedQueue.push({ resolve, reject });
    }).then((token) => token as string);
  }

  isRefreshing = true;

  return axios
    .post(`${api.defaults.baseURL}/auth/refresh`, {}, { withCredentials: true })
    .then(({ data }) => {
      const newAccessToken = data.accessToken as string;

      const store = useAuthStore.getState();
      if (store.user) {
        store.setAuth(store.user, newAccessToken);
      }

      processQueue(null, newAccessToken);
      return newAccessToken;
    })
    .catch((refreshError) => {
      processQueue(refreshError, null);
      if (options.onExpired) {
        options.onExpired(refreshError);
      }
      throw refreshError;
    })
    .finally(() => {
      isRefreshing = false;
    });
}

/** Sai da sessão e volta ao login com o aviso de empresa bloqueada. */
function sairPorEmpresaBloqueada() {
  useAuthStore.getState().logout();
  window.location.href = '/login?aviso=empresa-bloqueada';
}

// Response interceptor: handle 401 and token refresh
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const originalRequest = error.config;

    // Suporte da plataforma (etapa 6): sem renovação. Num 401 (acesso encerrado
    // ou vencido) ou com a empresa bloqueada, encerra e volta para o painel.
    if (useAuthStore.getState().user?.suporte && (error.response?.status === 401 || ehEmpresaBloqueada(error))) {
      useAuthStore.getState().encerrarSuporte();
      irPara('/plataforma');
      return Promise.reject(error);
    }

    // Empresa bloqueada: não adianta renovar o token. A tela de login mostra o
    // erro do próprio login, então só redireciona nas outras requisições.
    if (ehEmpresaBloqueada(error) && originalRequest?.url !== '/auth/login') {
      sairPorEmpresaBloqueada();
      return Promise.reject(error);
    }

    // Senha temporária: o backend só abre a troca de senha (etapa 5).
    if (error.response?.status === 403 && error.response?.data?.code === 'TROCAR_SENHA') {
      window.location.href = '/trocar-senha';
      return Promise.reject(error);
    }

    if (error.response?.status === 401 && !originalRequest._retry) {
      // Do not attempt to refresh if the original request was the refresh itself or login
      if (originalRequest.url === '/auth/refresh' || originalRequest.url === '/auth/login') {
        return Promise.reject(error);
      }

      if (isRefreshing) {
        return new Promise((resolve, reject) => {
          failedQueue.push({ resolve, reject });
        }).then((token) => {
          originalRequest.headers.Authorization = `Bearer ${token}`;
          return api(originalRequest);
        });
      }

      originalRequest._retry = true;

      return performRefresh({
        onExpired: (refreshError) => {
          if (ehEmpresaBloqueada(refreshError)) {
            sairPorEmpresaBloqueada();
            return;
          }
          useAuthStore.getState().logout();
          window.location.href = '/login';
        },
      })
        .then((newAccessToken) => {
          api.defaults.headers.common['Authorization'] = `Bearer ${newAccessToken}`;
          originalRequest.headers.Authorization = `Bearer ${newAccessToken}`;
          return api(originalRequest);
        })
        .catch((refreshError) => Promise.reject(refreshError));
    }

    return Promise.reject(error);
  }
);
