/**
 * Etapa 3a (seções 7.5 e 11 do desenho).
 *
 * Funções do banco para o que roda antes de existir empresa no contexto:
 * o login (acha o usuário pelo e-mail), a renovação do token (acha pelo id) e a
 * conferência de e-mail único no sistema todo. Quando a trava (RLS) for ligada
 * na 3b, a tabela users só mostra as linhas da empresa do contexto; estas
 * funções rodam como o dono da tabela e por isso continuam achando o usuário.
 *
 * Por passarem por cima da trava, cada uma faz uma coisa só:
 * - SECURITY DEFINER, STABLE e search_path fixo (public, pg_temp);
 * - nenhum EXECUTE para PUBLIC; só o usuário do app (vidracaria_app) executa;
 * - devolvem só o necessário. A do login devolve o hash da senha, porque o app
 *   compara com bcrypt; a da renovação não devolve.
 *
 * O down apaga as três.
 */
import type { Knex } from 'knex';

/** Assinaturas no formato de regprocedure. */
export const FUNCOES_SEM_EMPRESA = [
  'app_usuario_para_login(text)',
  'app_usuario_por_id(uuid)',
  'app_email_em_uso(text,uuid)',
] as const;

const USUARIO_DO_APP = 'vidracaria_app';
const OPCOES = 'LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp';

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    CREATE OR REPLACE FUNCTION app_usuario_para_login(p_email text)
    RETURNS TABLE (id uuid, name text, email text, role text, team_member_id uuid, company_id uuid, password_hash text)
    ${OPCOES}
    AS $$
      SELECT u.id, u.name::text, u.email::text, u.role::text, u.team_member_id, u.company_id, u.password_hash::text
      FROM users u
      WHERE u.email = p_email AND u.deleted_at IS NULL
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
      WHERE u.id = p_id AND u.deleted_at IS NULL
    $$
  `);

  await knex.raw(`
    CREATE OR REPLACE FUNCTION app_email_em_uso(p_email text, p_exceto uuid)
    RETURNS boolean
    ${OPCOES}
    AS $$
      SELECT EXISTS (
        SELECT 1 FROM users u
        WHERE u.email = p_email
          AND u.deleted_at IS NULL
          AND (p_exceto IS NULL OR u.id <> p_exceto)
      )
    $$
  `);

  for (const assinatura of FUNCOES_SEM_EMPRESA) {
    await knex.raw(`REVOKE ALL ON FUNCTION ${assinatura} FROM PUBLIC`);
  }

  // O usuário do app pode não existir (instalação nova, antes do script
  // scripts/db-criar-usuario-app.sh). O script dá o mesmo EXECUTE.
  const grants = FUNCOES_SEM_EMPRESA.map((a) => `GRANT EXECUTE ON FUNCTION ${a} TO ${USUARIO_DO_APP};`).join('\n');
  await knex.raw(`
    DO $$
    BEGIN
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '${USUARIO_DO_APP}') THEN
        ${grants}
      END IF;
    END
    $$
  `);
}

export async function down(knex: Knex): Promise<void> {
  for (const assinatura of FUNCOES_SEM_EMPRESA) {
    await knex.raw(`DROP FUNCTION IF EXISTS ${assinatura}`);
  }
}
