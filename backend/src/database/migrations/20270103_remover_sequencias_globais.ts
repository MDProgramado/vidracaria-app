/**
 * Etapa 6 (seção 7.4 do desenho): "As sequências globais ficam no banco até o
 * fim do projeto e são removidas numa migration final."
 *
 * Desde a etapa 2d1, o número do orçamento, o da OS e o código do cliente vêm
 * de company_counters, empresa por empresa. Nenhum código usa mais estas
 * sequências.
 *
 * O down recria as duas da 001_initial, continuando do maior número gravado.
 * A client_code_seq não volta: só existia em bancos antigos.
 */
import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.raw('DROP SEQUENCE IF EXISTS budget_number_seq, order_number_seq, client_code_seq');
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('CREATE SEQUENCE IF NOT EXISTS budget_number_seq START 1');
  await knex.raw('CREATE SEQUENCE IF NOT EXISTS order_number_seq START 1');
  await knex.raw("SELECT setval('budget_number_seq', COALESCE((SELECT MAX(number) FROM budgets), 0) + 1, false)");
  await knex.raw("SELECT setval('order_number_seq', COALESCE((SELECT MAX(number) FROM work_orders), 0) + 1, false)");
}
