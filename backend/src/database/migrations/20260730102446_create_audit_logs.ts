import { Knex } from 'knex';

export async function up(_knex: Knex): Promise<void> {
  // Table audit_logs is created in 004_create_audit_logs.ts
}

export async function down(_knex: Knex): Promise<void> {
  // No-op
}
