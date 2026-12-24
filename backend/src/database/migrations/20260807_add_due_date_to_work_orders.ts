import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  const hasDueDate = await knex.schema.hasColumn('work_orders', 'due_date');
  if (!hasDueDate) {
    await knex.schema.alterTable('work_orders', (table) => {
      table.date('due_date').nullable().comment('Data de vencimento calculada com base na condição de pagamento do orçamento');
    });
  }
}

export async function down(knex: Knex): Promise<void> {
  const hasDueDate = await knex.schema.hasColumn('work_orders', 'due_date');
  if (hasDueDate) {
    await knex.schema.alterTable('work_orders', (table) => {
      table.dropColumn('due_date');
    });
  }
}
