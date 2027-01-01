/**
 * Etapa 6 (seção 7.7 do desenho): suporte da plataforma.
 *
 * - `users.is_platform_support`: o usuário oculto "Suporte da plataforma", um
 *   por empresa (índice único parcial), papel ADMIN e sem senha ('!' não é um
 *   hash do bcrypt, então nenhuma senha confere).
 * - `audit_logs.support_by`: o admin da plataforma que fez a gravação.
 * - `platform_access_logs`: cada entrada de suporte (admin, empresa, início,
 *   validade, fim e IP), com a trava por empresa.
 * - Cria o usuário de suporte em toda empresa que já existe.
 * - As funções do login e da renovação deixam de achar esse usuário.
 *
 * O down volta as funções, marca os usuários de suporte como apagados (sem
 * apagar linhas que outras tabelas podem citar) e tira o resto.
 */
import type { Knex } from 'knex';

/** Tabelas com company_id criadas aqui, com a mesma trava da 20261230_trava_por_empresa. */
export const TABELAS_COM_TRAVA_DO_SUPORTE = ['platform_access_logs'] as const;

const OPCOES = 'LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp';
const EMPRESA_DA_TRANSACAO = "nullif(current_setting('app.company_id', true), '')::uuid";
const EMAIL_DO_SUPORTE = "'suporte-' || c.id::text || '@plataforma.invalid'";

/** As duas funções de 20261230_funcoes_sem_empresa, com um filtro a mais (ou nenhum). */
async function recriarFuncoesDeLogin(knex: Knex, filtroExtra: string): Promise<void> {
  // CREATE OR REPLACE mantém o dono e o EXECUTE dado ao usuário do app.
  await knex.raw(`
    CREATE OR REPLACE FUNCTION app_usuario_para_login(p_email text)
    RETURNS TABLE (id uuid, name text, email text, role text, team_member_id uuid, company_id uuid, password_hash text)
    ${OPCOES}
    AS $$
      SELECT u.id, u.name::text, u.email::text, u.role::text, u.team_member_id, u.company_id, u.password_hash::text
      FROM users u
      WHERE u.email = p_email AND u.deleted_at IS NULL${filtroExtra}
      LIMIT 1
    $$
  `);

  await knex.raw(`
    CREATE OR REPLACE FUNCTION app_usuario_por_id(p_id uuid)
    RETURNS TABLE (id uuid, name text, email text, role text, team_member_id uuid, company_id uuid)
    ${OPCOES}
    AS $$
      SELECT u.id, u.name::text, u.email::text, u.role::text, u.team_member_id, u.company_id
      FROM users u
      WHERE u.id = p_id AND u.deleted_at IS NULL${filtroExtra}
    $$
  `);
}

export async function up(knex: Knex): Promise<void> {
  await knex.raw('ALTER TABLE users ADD COLUMN is_platform_support boolean NOT NULL DEFAULT false');
  await knex.raw('CREATE UNIQUE INDEX users_um_suporte_por_empresa ON users (company_id) WHERE is_platform_support');

  await knex.raw('ALTER TABLE audit_logs ADD COLUMN support_by uuid NULL REFERENCES platform_admins(id) ON DELETE SET NULL');

  await knex.raw(`
    CREATE TABLE platform_access_logs (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      company_id uuid NOT NULL REFERENCES companies(id) ON DELETE CASCADE,
      admin_id uuid NULL REFERENCES platform_admins(id) ON DELETE SET NULL,
      started_at timestamptz NOT NULL DEFAULT now(),
      expires_at timestamptz NOT NULL,
      ended_at timestamptz NULL,
      ip varchar(64) NULL
    )
  `);
  await knex.raw('CREATE INDEX platform_access_logs_empresa_inicio ON platform_access_logs (company_id, started_at)');
  await knex.raw('ALTER TABLE platform_access_logs ENABLE ROW LEVEL SECURITY');
  await knex.raw(`
    CREATE POLICY isolamento_empresa ON platform_access_logs
      USING (company_id = ${EMPRESA_DA_TRANSACAO})
      WITH CHECK (company_id = ${EMPRESA_DA_TRANSACAO})
  `);

  // Um down seguido de up: o usuário de suporte antigo ficou marcado como
  // apagado, com o mesmo e-mail (único no sistema todo). Ele volta.
  await knex.raw(`
    UPDATE users u SET is_platform_support = true, deleted_at = NULL
    FROM companies c
    WHERE u.company_id = c.id AND u.email = ${EMAIL_DO_SUPORTE}
  `);
  await knex.raw(`
    INSERT INTO users (company_id, name, email, password_hash, role, is_platform_support)
    SELECT c.id, 'Suporte da plataforma', ${EMAIL_DO_SUPORTE}, '!', 'ADMIN', true
    FROM companies c
    WHERE NOT EXISTS (SELECT 1 FROM users u WHERE u.company_id = c.id AND u.is_platform_support)
  `);

  await recriarFuncoesDeLogin(knex, ' AND NOT u.is_platform_support');
}

export async function down(knex: Knex): Promise<void> {
  await recriarFuncoesDeLogin(knex, '');
  await knex.raw('UPDATE users SET deleted_at = now() WHERE is_platform_support AND deleted_at IS NULL');
  await knex.raw('DROP TABLE IF EXISTS platform_access_logs');
  await knex.raw('ALTER TABLE audit_logs DROP COLUMN IF EXISTS support_by');
  await knex.raw('DROP INDEX IF EXISTS users_um_suporte_por_empresa');
  await knex.raw('ALTER TABLE users DROP COLUMN IF EXISTS is_platform_support');
}
