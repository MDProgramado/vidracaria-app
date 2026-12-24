import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('budgets', (table) => {
    table.string('pdf_url', 512).nullable();
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('budgets', (table) => {
    table.dropColumn('pdf_url');
  });
}
