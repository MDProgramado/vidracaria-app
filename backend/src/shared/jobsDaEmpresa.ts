/**
 * Roda o processador de um job da fila dentro da empresa de quem pediu
 * (seção 7.5 do desenho). Todo job leva `companyId` no payload. Job sem
 * empresa (por exemplo, um que já estava na fila antes desta versão) falha
 * e fica no log, sem tocar no banco.
 */
import { runAsCompany } from './companyContext';
import { logger } from './logger';

export async function rodarJobNaEmpresa<T>(
  data: { companyId?: string } | null | undefined,
  nomeDoJob: string,
  fn: () => Promise<T>,
): Promise<T> {
  const companyId = data?.companyId;
  if (!companyId) {
    logger.error(`[${nomeDoJob}] Job sem empresa: ${JSON.stringify(data ?? null)}`);
    throw new Error('Job sem empresa');
  }
  return runAsCompany(companyId, fn);
}
