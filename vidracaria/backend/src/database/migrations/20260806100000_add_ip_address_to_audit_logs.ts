import { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  const hasIpAddress = await knex.schema.hasColumn('audit_logs', 'ip_address');
  
  if (!hasIpAddress) {
    await knex.schema.alterTable('audit_logs', (table) => {
      table.string('ip_address', 45).nullable();
    });
  }
}

export async function down(knex: Knex): Promise<void> {
  const hasIpAddress = await knex.schema.hasColumn('audit_logs', 'ip_address');
  
  if (hasIpAddress) {
    await knex.schema.alterTable('audit_logs', (table) => {
      table.dropColumn('ip_address');
    });
  }
}
