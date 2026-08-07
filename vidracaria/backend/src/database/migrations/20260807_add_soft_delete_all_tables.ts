import { Knex } from 'knex';

const criticalTables = [
  'budgets',
  'budget_items',
  'work_orders',
  'order_events',
  'purchase_lists',
  'purchase_items',
  'schedule_events',
  'install_photos',
  'install_signatures',
  'payments',
  'measurements',
  'measurement_photos',
  'product_templates',
  'template_items',
  'glass_prices',
  'accessories',
  'labor_prices',
  'team_members',
  'users'
];

export async function up(knex: Knex): Promise<void> {
  for (const tableName of criticalTables) {
    const hasTable = await knex.schema.hasTable(tableName);
    if (!hasTable) continue;

    const hasColumn = await knex.schema.hasColumn(tableName, 'deleted_at');
    if (!hasColumn) {
      await knex.schema.alterTable(tableName, (table) => {
        table.timestamp('deleted_at', { useTz: true }).defaultTo(null);
        table.index(['deleted_at'], `idx_${tableName}_deleted_at`);
      });
    }
  }
}

export async function down(knex: Knex): Promise<void> {
  for (const tableName of criticalTables) {
    const hasTable = await knex.schema.hasTable(tableName);
    if (!hasTable) continue;

    const hasColumn = await knex.schema.hasColumn(tableName, 'deleted_at');
    if (hasColumn) {
      await knex.schema.alterTable(tableName, (table) => {
        table.dropIndex(['deleted_at'], `idx_${tableName}_deleted_at`);
        table.dropColumn('deleted_at');
      });
    }
  }
}
