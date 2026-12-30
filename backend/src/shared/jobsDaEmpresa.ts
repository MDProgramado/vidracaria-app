/**
 * Roda o processador de um job da fila dentro da empresa de quem pediu
 * (seção 7.5 do desenho). Todo job leva `companyId` no payload. Job sem
 * empresa (por exemplo, um que já estava na fila antes desta versão) falha
 * e fica no log, sem tocar no banco.
 */
import db from '../config/database';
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

/**
 * Para tarefas que rodam fora de requisição (node-cron, timers): roda `fn` em
 * cada empresa, uma de cada vez, com a empresa no contexto. Com a trava do
 * banco ligada, uma consulta sem empresa não vê nenhuma linha.
 *
 * A tabela companies não tem trava, então a lista sai sem contexto. Se uma
 * empresa der erro, ele vai para o log e as outras seguem.
 */
export async function paraCadaEmpresa(
  nomeDaTarefa: string,
  fn: (companyId: string) => Promise<void>,
): Promise<void> {
  const empresas: string[] = await db('companies').orderBy('created_at').pluck('id');
  for (const companyId of empresas) {
    try {
      await runAsCompany(companyId, () => fn(companyId));
    } catch (err) {
      logger.error(`[${nomeDaTarefa}] Erro na empresa ${companyId}: ${(err as Error).message}`);
    }
  }
}
