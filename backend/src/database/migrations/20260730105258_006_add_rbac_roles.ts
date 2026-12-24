import type { Knex } from "knex";

export const config = { transaction: false };

export async function up(knex: Knex): Promise<void> {
  // 1. Add roles to user_role ENUM
  if (knex.client.config.client === 'pg') {
    await knex.raw(`ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'GERENTE'`);
    await knex.raw(`ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'VENDEDOR'`);
    await knex.raw(`ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'INSTALADOR'`);
  }

  // 2. Add team_member_id to users
  await knex.schema.alterTable("users", (table) => {
    table.uuid("team_member_id").references("id").inTable("team_members").onDelete("SET NULL");
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable("users", (table) => {
    table.dropColumn("team_member_id");
  });
  // Note: PostgreSQL does not easily support dropping ENUM values. 
  // We leave the added values in the ENUM on rollback to avoid complex down migrations.
}
