import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  // Add deleted_at to clients
  await knex.schema.alterTable("clients", (table) => {
    table.timestamp("deleted_at", { useTz: true }).defaultTo(null);
  });

  // Add deleted_at to client_worksites
  await knex.schema.alterTable("client_worksites", (table) => {
    table.timestamp("deleted_at", { useTz: true }).defaultTo(null);
  });

  // Add deleted_at to contacts
  await knex.schema.alterTable("contacts", (table) => {
    table.timestamp("deleted_at", { useTz: true }).defaultTo(null);
  });

  // Add deleted_at to attachments
  await knex.schema.alterTable("attachments", (table) => {
    table.timestamp("deleted_at", { useTz: true }).defaultTo(null);
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable("attachments", (table) => {
    table.dropColumn("deleted_at");
  });

  await knex.schema.alterTable("contacts", (table) => {
    table.dropColumn("deleted_at");
  });

  await knex.schema.alterTable("client_worksites", (table) => {
    table.dropColumn("deleted_at");
  });

  await knex.schema.alterTable("clients", (table) => {
    table.dropColumn("deleted_at");
  });
}
