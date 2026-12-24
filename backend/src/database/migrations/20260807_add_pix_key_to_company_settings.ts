import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  const hasColumn = await knex.schema.hasColumn("company_settings", "pix_key");
  if (!hasColumn) {
    await knex.schema.table("company_settings", (table) => {
      table.string("pix_key", 255).nullable();
    });
  }
}

export async function down(knex: Knex): Promise<void> {
  const hasColumn = await knex.schema.hasColumn("company_settings", "pix_key");
  if (hasColumn) {
    await knex.schema.table("company_settings", (table) => {
      table.dropColumn("pix_key");
    });
  }
}
