/**
 * Acesso de suporte da plataforma (seção 7.7 do desenho).
 *
 * - O token de suporte só vale enquanto o acesso dele estiver aberto: sem
 *   `ended_at` e antes de `expires_at`. Assim, "Sair do suporte" encerra o
 *   token na hora, mesmo com o JWT ainda dentro da validade.
 * - "Durante o acesso de suporte, toda gravação (POST, PUT, PATCH, DELETE, em
 *   qualquer rota) vai para `audit_logs` com a marca de suporte (`support_by`)."
 */
import type { Response } from 'express';
import db from '../config/database';
import { asyncContext } from '../shared/asyncContext';
import { runAsCompany } from '../shared/companyContext';
import { scoped } from '../shared/companyScope';
import { logger } from '../shared/logger';
import type { AuthRequest } from './auth';

const GRAVACOES = ['POST', 'PUT', 'PATCH', 'DELETE'];

export async function acessoDeSuporteAberto(companyId: string, acessoId: string): Promise<boolean> {
  return runAsCompany(companyId, async () => {
    const linha = await scoped('platform_access_logs')
      .where({ id: acessoId })
      .whereNull('ended_at')
      .where('expires_at', '>', db.fn.now())
      .first('id');
    return Boolean(linha);
  });
}

/** A marca para as linhas de audit_logs: `support_by` quando a requisição é do suporte. */
export function marcaDeSuporte(): { support_by: string } | Record<string, never> {
  const supportBy = asyncContext.getStore()?.supportBy;
  return supportBy ? { support_by: supportBy } : {};
}

/** Marca na requisição: a gravação dela já vai para a auditoria. */
const JA_REGISTRADA = Symbol('gravacaoDoSuporteRegistrada');

/**
 * No suporte, grava toda requisição de escrita em audit_logs quando a resposta
 * acaba, com o status dela. Se a gravação falhar, só vai para o log.
 *
 * - Uma linha por requisição: algumas rotas passam por dois `authenticate`
 *   (o do router montado em /api e o delas).
 * - Escuta 'close', que o Node emite quando a resposta termina e também quando
 *   a conexão cai antes disso ('finish' não vem nesse caso).
 */
export function registrarGravacaoDoSuporte(req: AuthRequest, res: Response): void {
  const user = req.user;
  if (!user?.supportBy || !GRAVACOES.includes(req.method)) return;
  const marcada = req as AuthRequest & { [JA_REGISTRADA]?: boolean };
  if (marcada[JA_REGISTRADA]) return;
  marcada[JA_REGISTRADA] = true;
  const { companyId, userId, supportBy } = user;
  const caminho = req.originalUrl.split('?')[0].slice(0, 255);
  res.once('close', () => {
    runAsCompany(companyId, async () => {
      await db('audit_logs').insert({
        company_id: companyId,
        user_id: userId,
        action: req.method,
        entity: 'suporte',
        entity_id: caminho,
        new_values: JSON.stringify({ status: res.statusCode }),
        ip_address: req.ip ? req.ip.slice(0, 45) : null,
        support_by: supportBy,
      });
    }).catch((erro) => logger.error('[Audit] Falha ao gravar a auditoria do suporte', erro));
  });
}
