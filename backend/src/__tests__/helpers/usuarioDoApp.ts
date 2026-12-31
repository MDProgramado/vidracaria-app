/**
 * Um usuário do banco igual ao do app (scripts/db-criar-usuario-app.sh), para
 * os testes chamarem as funções do banco sem superusuário.
 * A senha vale só para o banco de teste local e da CI.
 */
import knex, { Knex } from 'knex';
import config from '../../knexfile';
import db from '../../config/database';
import { FUNCOES_SEM_EMPRESA } from '../../database/migrations/20261230_funcoes_sem_empresa';
import { FUNCAO_LIBERAR_ENDPOINT_PUSH } from '../../database/migrations/20261231_funcao_liberar_endpoint_push';

const USUARIO = 'vidracaria_app';
const SENHA = 'teste-local';

export async function conexaoComoUsuarioDoApp(): Promise<Knex> {
  await db.raw(`
    DO $$
    BEGIN
      IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '${USUARIO}') THEN
        CREATE ROLE ${USUARIO} LOGIN;
      END IF;
      EXECUTE format('GRANT CONNECT ON DATABASE %I TO %I', current_database(), '${USUARIO}');
    END
    $$;
  `);
  await db.raw(
    `ALTER ROLE ${USUARIO} WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '${SENHA}'`,
  );
  await db.raw(`GRANT USAGE ON SCHEMA public TO ${USUARIO}`);
  await db.raw(`GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO ${USUARIO}`);
  await db.raw(`GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA public TO ${USUARIO}`);
  // Como no script: os admins da plataforma o app só lê.
  await db.raw(`REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON platform_admins FROM ${USUARIO}`);
  for (const assinatura of [...FUNCOES_SEM_EMPRESA, FUNCAO_LIBERAR_ENDPOINT_PUSH]) {
    await db.raw(`GRANT EXECUTE ON FUNCTION ${assinatura} TO ${USUARIO}`);
  }

  return knex({ ...config.test, connection: urlDoUsuarioDoApp(), pool: { min: 0, max: 2 } });
}

/** A URL do banco de teste, com o usuário do app no lugar do superusuário. */
export function urlDoUsuarioDoApp(): string {
  const url = new URL(process.env.TEST_DATABASE_URL as string);
  url.username = USUARIO;
  url.password = SENHA;
  return url.toString();
}
