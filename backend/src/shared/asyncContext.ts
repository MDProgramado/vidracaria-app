import { AsyncLocalStorage } from 'node:async_hooks';

export interface AppContext {
  requestId: string;
  userId?: string;
  /** Empresa de quem fez a requisição (vem do token). */
  companyId?: string;
  /** Admin da plataforma, quando a requisição vem de um acesso de suporte (etapa 6). */
  supportBy?: string;
}

export const asyncContext = new AsyncLocalStorage<AppContext>();
