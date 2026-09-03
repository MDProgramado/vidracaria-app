import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  const hasTable = await knex.schema.hasTable("budget_examples");
  if (!hasTable) {
    await knex.schema.createTable("budget_examples", (table) => {
      table.uuid("id").primary().defaultTo(knex.raw("gen_random_uuid()"));
      table.string("name", 255).notNullable();
      table.text("description").nullable();
      table.uuid("template_id").nullable().references("id").inTable("product_templates").onDelete("SET NULL");
      table.decimal("default_width", 8, 2).nullable();
      table.decimal("default_height", 8, 2).nullable();
      table.uuid("default_glass_id").nullable().references("id").inTable("glass_prices").onDelete("SET NULL");
      table.string("payment_condition", 100).defaultTo("50/50");
      table.decimal("estimated_price", 10, 2).defaultTo(0);
      table.timestamp("created_at").defaultTo(knex.fn.now());
      table.timestamp("updated_at").defaultTo(knex.fn.now());
      table.timestamp("deleted_at").nullable();
    });
  }
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists("budget_examples");
}
