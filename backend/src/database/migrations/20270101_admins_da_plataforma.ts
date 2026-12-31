/**
 * Etapa 5 (seção 7.6 do desenho): os admins da plataforma.
 *
 * A tabela não tem `company_id` nem trava: ela não é de nenhuma vidraçaria.
 * O usuário do app só lê (o login da plataforma). Quem cria e troca senha é o
 * script `criarAdminDaPlataforma`, que roda no container `migrate`, com o
 * superusuário do banco.
 */
import type { Knex } from 'knex';

const USUARIO_DO_APP = 'vidracaria_app';

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    CREATE TABLE platform_admins (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      name varchar(120) NOT NULL,
      email varchar(255) NOT NULL UNIQUE
        CONSTRAINT platform_admins_email_minusculo CHECK (email = lower(email)),
      password_hash varchar(255) NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now()
    )
  `);
  // As permissões padrão do schema dão ao app INSERT/UPDATE/DELETE em toda
  // tabela nova. Aqui ele fica só com SELECT.
  await knex.raw(`
    DO $$
    BEGIN
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '${USUARIO_DO_APP}') THEN
        REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON platform_admins FROM ${USUARIO_DO_APP};
        GRANT SELECT ON platform_admins TO ${USUARIO_DO_APP};
      END IF;
    END
    $$
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('DROP TABLE IF EXISTS platform_admins');
}
