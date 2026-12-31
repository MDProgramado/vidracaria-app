/**
 * Etapa 5 (seção 7.6 do desenho).
 * - `last_login_at`: o painel mostra o último acesso de cada vidraçaria.
 * - `must_change_password`: o ADMIN cadastrado pelo painel recebe uma senha
 *   temporária e precisa trocá-la no primeiro login.
 */
import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('users', (t) => {
    t.timestamp('last_login_at', { useTz: true }).nullable();
    t.boolean('must_change_password').notNullable().defaultTo(false);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('users', (t) => {
    t.dropColumn('must_change_password');
    t.dropColumn('last_login_at');
  });
}
