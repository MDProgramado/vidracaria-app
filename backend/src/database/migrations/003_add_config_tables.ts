import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  // ============================================
  // COMPANY SETTINGS
  // ============================================
  await knex.schema.createTable("company_settings", (table) => {
    table
      .uuid("id")
      .primary()
      .defaultTo(knex.raw("gen_random_uuid()"));
    table.string("name", 255).notNullable();
    table.string("cnpj", 18);
    table.string("phone", 20);
    table.string("email", 255);
    table.string("address", 500);
    table.string("logo_url", 500);
    table.string("pix_key", 255).nullable();
    table.string("bank_name", 100).nullable();
    table.string("bank_agency", 20).nullable();
    table.string("bank_account", 20).nullable();
    table.string("bank_account_type", 20).defaultTo("corrente");
    table.string("pix_key_type", 20).defaultTo("cpf");
    table.text("payment_instructions").nullable();
    table.string("default_payment_method", 20).defaultTo("PIX");
    table
      .timestamp("created_at", { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());
    table
      .timestamp("updated_at", { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());
  });

  // ============================================
  // SYSTEM PARAMETERS (Key-Value)
  // ============================================
  await knex.schema.createTable("system_parameters", (table) => {
    table.string("key", 100).primary();
    table.jsonb("value").notNullable();
    table.string("description", 500);
    table
      .timestamp("updated_at", { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());
  });

  // Insert default company profile
  await knex("company_settings").insert({
    name: "Minha Vidraçaria",
    phone: "(00) 00000-0000",
  });

  // Insert default system parameters
  await knex("system_parameters").insert([
    {
      key: "rounding_cm",
      value: JSON.stringify(0.5),
      description: "Arredondamento de medidas lineares (múltiplo em cm)"
    },
    {
      key: "rounding_m2_places",
      value: JSON.stringify(2),
      description: "Casas decimais no m2"
    },
    {
      key: "rounding_m2_type",
      value: JSON.stringify("ceil"),
      description: "ceil, round ou floor"
    },
    {
      key: "margin_waste_pct",
      value: JSON.stringify(10),
      description: "Margem de perda padrão para lista de compras (%)"
    },
    {
      key: "min_budget_value",
      value: JSON.stringify(50),
      description: "Valor mínimo para um orçamento"
    },
    {
      key: "min_profit_margin_pct",
      value: JSON.stringify(30),
      description: "Margem de lucro mínima (%)"
    },
    {
      key: "default_validity_days",
      value: JSON.stringify(7),
      description: "Validade padrão de novos orçamentos (dias)"
    },
    {
      key: "default_execution_days",
      value: JSON.stringify(7),
      description: "Prazo de execução sugerido (dias úteis)"
    }
  ]);
  // ============================================
  // BUDGET EXAMPLES
  // ============================================
  const hasExamples = await knex.schema.hasTable("budget_examples");
  if (!hasExamples) {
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
  await knex.schema.dropTableIfExists("system_parameters");
  await knex.schema.dropTableIfExists("company_settings");
}
