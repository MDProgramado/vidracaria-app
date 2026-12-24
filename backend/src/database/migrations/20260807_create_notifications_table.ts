import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  const exists = await knex.schema.hasTable("notifications");
  if (!exists) {
    await knex.schema.createTable("notifications", (table) => {
      table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
      table.uuid("user_id").nullable(); // Nullable for global notifications
      table.string("title", 255).notNullable();
      table.text("message").notNullable();
      table.string("type", 50).notNullable().defaultTo("INFO"); // INFO, WARNING, ACTION
      table.boolean("read").notNullable().defaultTo(false);
      table.string("link", 500).nullable();
      table.timestamp("created_at", { useTz: true }).notNullable().defaultTo(knex.fn.now());
      
      table.index(["user_id", "read"]);
      table.index(["created_at"]);
    });
  }
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists("notifications");
}
