import { AsyncLocalStorage } from 'node:async_hooks';

export interface AppContext {
  requestId: string;
  userId?: string;
}

export const asyncContext = new AsyncLocalStorage<AppContext>();
