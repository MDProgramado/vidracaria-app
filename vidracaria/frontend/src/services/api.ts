import axios from 'axios';
import { useAuthStore } from '../stores/authStore';

const API_URL = (import.meta as any).env.VITE_API_URL || 'http://localhost:3000/api';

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
export function performRefresh(options: { onExpired?: () => void } = {}): Promise<string> {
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
        options.onExpired();
      }
      throw refreshError;
    })
    .finally(() => {
      isRefreshing = false;
    });
}

// Response interceptor: handle 401 and token refresh
api.interceptors.response.use(
  (response) => response,
  (error) => {
    const originalRequest = error.config;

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
        onExpired: () => {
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
