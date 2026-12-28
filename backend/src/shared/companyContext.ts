import { asyncContext } from './asyncContext';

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
