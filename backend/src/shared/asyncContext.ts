import { AsyncLocalStorage } from 'node:async_hooks';

export interface AppContext {
  requestId: string;
  userId?: string;
  /** Empresa de quem fez a requisição (vem do token). */
  companyId?: string;
}

export const asyncContext = new AsyncLocalStorage<AppContext>();
