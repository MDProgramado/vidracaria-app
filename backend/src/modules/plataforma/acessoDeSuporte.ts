/**
 * Entrar no sistema de uma vidraçaria pelo painel (seção 7.7 do desenho).
 *
 * Cada entrada grava uma linha em `platform_access_logs` (admin, empresa,
 * início, validade de 1 hora, fim e IP) e devolve um token de empresa do
 * usuário oculto de suporte, com `supportBy` e o id do acesso. Não há token de
 * renovação: quando o acesso fecha (sair ou vencer), o token para de valer.
 */
import jwt from 'jsonwebtoken';
import db from '../../config/database';
import { env } from '../../config/env';
import { runAsCompany } from '../../shared/companyContext';
import { scoped } from '../../shared/companyScope';
import { ValidationError } from '../../shared/errors';
import { usuarioDaResposta, type UsuarioDaResposta } from '../auth/auth.service';
import { ehUuid } from './empresas.schema';
import { EmpresaNaoEncontrada } from './empresas.service';
import { garantirUsuarioDeSuporte } from './usuarioDeSuporte';

const JWT_SECRET = env.JWT_SECRET || 'super-secret-key';

export type EntradaDeSuporte = {
  accessToken: string;
  user: UsuarioDaResposta & { suporte: true };
  expiraEm: string;
};

export type AcessoDeSuporte = { id: string; inicio: string; fim: string | null; emAndamento: boolean };

export async function entrarParaSuporte(companyId: string, adminId: string, ip: string | undefined): Promise<EntradaDeSuporte> {
  if (!ehUuid(companyId)) throw new EmpresaNaoEncontrada();
  const empresa = await db('companies').where({ id: companyId }).whereNull('deleted_at').first('id', 'status');
  if (!empresa) throw new EmpresaNaoEncontrada();
  if (empresa.status === 'BLOQUEADA') {
    throw new ValidationError('A vidraçaria está bloqueada. Desbloqueie para entrar.');
  }

  const { usuario, acesso } = await runAsCompany(companyId, () =>
    db.transaction(async (trx) => {
      const userId = await garantirUsuarioDeSuporte(trx, companyId);
      const [linha] = await trx('platform_access_logs')
        .insert({
          company_id: companyId,
          admin_id: adminId,
          expires_at: trx.raw("now() + interval '1 hour'"),
          ip: ip ? ip.slice(0, 64) : null,
        })
        .returning(['id', 'expires_at']);
      const doBanco = await trx('users').where({ id: userId }).first();
      return { usuario: doBanco, acesso: linha };
    }),
  );

  const accessToken = jwt.sign(
    { userId: usuario.id, role: 'ADMIN', companyId, supportBy: adminId, acessoId: acesso.id },
    JWT_SECRET,
    { expiresIn: '1h' },
  );
  return {
    accessToken,
    user: { ...usuarioDaResposta(usuario, false), suporte: true },
    expiraEm: new Date(acesso.expires_at).toISOString(),
  };
}

/** "Sair do suporte": fecha o acesso. Roda no contexto da empresa da requisição. */
export async function encerrarAcessoDeSuporte(acessoId: string): Promise<void> {
  await scoped('platform_access_logs').where({ id: acessoId }).whereNull('ended_at').update({ ended_at: db.fn.now() });
}

/** Os acessos de suporte da empresa da requisição nos últimos 30 dias, o mais novo primeiro. */
export async function acessosDosUltimos30Dias(): Promise<AcessoDeSuporte[]> {
  const linhas: Array<{ id: string; started_at: Date; fim: Date | null }> = await scoped('platform_access_logs')
    .where('started_at', '>=', db.raw("now() - interval '30 days'"))
    .orderBy('started_at', 'desc')
    .select('id', 'started_at', db.raw('coalesce(ended_at, case when expires_at <= now() then expires_at end) as fim'));
  return linhas.map((l) => ({
    id: l.id,
    inicio: new Date(l.started_at).toISOString(),
    fim: l.fim ? new Date(l.fim).toISOString() : null,
    emAndamento: l.fim === null,
  }));
}
