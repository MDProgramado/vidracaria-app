import axios from 'axios';
import { usePlataformaStore } from '../stores/plataformaStore';

/** Cliente do painel da plataforma: token próprio, sem cookie de renovação. */
export const apiPlataforma = axios.create({ baseURL: '/api/plataforma' });

apiPlataforma.interceptors.request.use((config) => {
  const token = usePlataformaStore.getState().token;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// O token dura 2 horas e não renova: num 401, volta para o login do painel.
apiPlataforma.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && error.config?.url !== '/login') {
      usePlataformaStore.getState().sair();
      window.location.href = '/plataforma/login';
    }
    return Promise.reject(error);
  },
);
