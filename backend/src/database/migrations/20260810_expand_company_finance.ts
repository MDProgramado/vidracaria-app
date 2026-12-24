import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  const hasTable = await knex.schema.hasTable("company_settings");
  if (!hasTable) return;

  const cols = [
    { name: "bank_name", type: "string", length: 100 },
    { name: "bank_agency", type: "string", length: 20 },
    { name: "bank_account", type: "string", length: 20 },
    { name: "bank_account_type", type: "string", length: 20, default: "corrente" },
    { name: "pix_key_type", type: "string", length: 20, default: "cpf" },
    { name: "payment_instructions", type: "text" },
    { name: "default_payment_method", type: "string", length: 20, default: "PIX" }
  ];

  for (const col of cols) {
    const exists = await knex.schema.hasColumn("company_settings", col.name);
    if (!exists) {
      await knex.schema.table("company_settings", (table) => {
        if (col.type === "text") {
          table.text(col.name).nullable();
        } else {
          let columnBuilder = table.string(col.name, col.length).nullable();
          if (col.default) {
            columnBuilder.defaultTo(col.default);
          }
        }
      });
    }
  }
}

export async function down(knex: Knex): Promise<void> {
  const hasTable = await knex.schema.hasTable("company_settings");
  if (!hasTable) return;

  const colNames = [
    "bank_name",
    "bank_agency",
    "bank_account",
    "bank_account_type",
    "pix_key_type",
    "payment_instructions",
    "default_payment_method"
  ];

  for (const name of colNames) {
    const exists = await knex.schema.hasColumn("company_settings", name);
    if (exists) {
      await knex.schema.table("company_settings", (table) => {
        table.dropColumn(name);
      });
    }
  }
}
