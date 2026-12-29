import type { Knex } from 'knex';

/**
 * Etapa 2d1 (seções 7.3 e 7.4 do desenho): cada empresa conta do 1 o número do
 * orçamento, o da OS e o código do cliente.
 *
 * - company_counters guarda o último número de cada empresa. Não tem linhas
 *   iniciais: o primeiro número sai do maior que a empresa já tem
 *   (shared/contadores.ts).
 * - O banco recusa número repetido na mesma empresa.
 * - As sequências globais (budget_number_seq, order_number_seq) ficam no banco
 *   até a migration final do projeto.
 *
 * O down volta o código do cliente a ser único no sistema todo. Ele falha se o
 * mesmo código já existir em duas empresas. Hoje só existe a empresa modelo.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('company_counters', (t) => {
    t.uuid('company_id').notNullable().references('id').inTable('companies').onDelete('CASCADE');
    t.string('name', 30).notNullable();
    t.integer('value').notNullable();
    t.timestamp('created_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.timestamp('updated_at', { useTz: true }).notNullable().defaultTo(knex.fn.now());
    t.primary(['company_id', 'name']);
  });
  await knex.raw(
    "ALTER TABLE company_counters ADD CONSTRAINT company_counters_name_check CHECK (name IN ('budget', 'order', 'client_code'))",
  );

  await knex.schema.alterTable('budgets', (t) => {
    t.unique(['company_id', 'number'], { indexName: 'budgets_company_number_unique' });
  });
  await knex.schema.alterTable('work_orders', (t) => {
    t.unique(['company_id', 'number'], { indexName: 'work_orders_company_number_unique' });
  });
  await knex.schema.alterTable('clients', (t) => {
    t.dropUnique(['code'], 'clients_code_unique');
    t.unique(['company_id', 'code'], { indexName: 'clients_company_code_unique' });
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('clients', (t) => {
    t.dropUnique(['company_id', 'code'], 'clients_company_code_unique');
    t.unique(['code'], { indexName: 'clients_code_unique' });
  });
  await knex.schema.alterTable('work_orders', (t) => {
    t.dropUnique(['company_id', 'number'], 'work_orders_company_number_unique');
  });
  await knex.schema.alterTable('budgets', (t) => {
    t.dropUnique(['company_id', 'number'], 'budgets_company_number_unique');
  });
  await knex.schema.dropTable('company_counters');
}
