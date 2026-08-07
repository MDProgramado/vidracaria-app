import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {

  // Create indexes safely with IF NOT EXISTS
  await knex.raw(`
    CREATE INDEX IF NOT EXISTS idx_budgets_status ON budgets(status);
    CREATE INDEX IF NOT EXISTS idx_budgets_created_at ON budgets(created_at);
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('budgets', (table) => {
    table.dropIndex(['status'], 'idx_budgets_status');
    table.dropIndex(['created_at'], 'idx_budgets_created_at');
  });

  await knex.schema.alterTable('finance_transactions', (table) => {
    table.dropIndex(['status'], 'idx_finance_status');
    table.dropIndex(['due_date'], 'idx_finance_due_date');
    table.dropIndex(['type'], 'idx_finance_type');
  });
}
