import { asyncContext } from './asyncContext';

/** Empresa do contexto atual, ou `undefined` se não houver. Não lança erro. */
export function companyIdDoContexto(): string | undefined {
  return asyncContext.getStore()?.companyId || undefined;
}

/**
 * Empresa da requisição atual. Falha se não houver empresa no contexto, para
 * que uma tarefa sem empresa nunca leia ou grave dados de uma empresa qualquer.
 */
export function currentCompanyId(): string {
  const companyId = asyncContext.getStore()?.companyId;
  if (!companyId) {
    throw new Error('Requisição sem empresa no contexto');
  }
  return companyId;
}

/**
 * Roda `fn` com `companyId` no contexto, mantendo o resto (requestId, userId).
 * Para testes, scripts e, na etapa 2d, jobs.
 */
export function runAsCompany<T>(companyId: string, fn: () => Promise<T>): Promise<T> {
  const atual = asyncContext.getStore();
  return asyncContext.run({ requestId: atual?.requestId ?? 'sem-requisicao', ...atual, companyId }, fn);
}
