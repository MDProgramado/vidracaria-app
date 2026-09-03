import type { Knex } from "knex";

/**
 * Migration principal — Cria todas as tabelas, ENUMs, índices e sequences
 * do sistema de gestão para vidraçaria conforme Seção 4.2 do SDD.
 *
 * Regras seguidas:
 * - DB-004: Valores monetários DECIMAL(10,2) — NUNCA float/double
 * - DB-005: Migration reversível (down implementado)
 * - DB-001: Transações gerenciadas pelo Knex automaticamente
 * - DB-002: Índices para colunas de WHERE, JOIN, ORDER BY
 */
export async function up(knex: Knex): Promise<void> {
  // ============================================
  // ENUMs
  // ============================================
  if (knex.client.config.client === 'pg') {
    await knex.raw(`
      CREATE TYPE client_type AS ENUM ('PF', 'PJ');
  
      CREATE TYPE budget_status AS ENUM (
        'EM_ELABORACAO', 'ENVIADO_AGUARDANDO_APROVACAO', 'RECUSADO',
        'EXPIRADO', 'INCOMPLETO', 'AGUARDANDO_MEDICAO',
        'MEDICAO_REALIZADA', 'APROVADO_OS_GERADA'
      );
  
      CREATE TYPE order_status AS ENUM (
        'AGUARDANDO_COMPRA', 'MATERIAIS_COMPRADOS', 'EM_CORTE_MONTAGEM',
        'PRONTO_PARA_INSTALACAO', 'EM_INSTALACAO',
        'CONCLUIDO_AGUARDANDO_PAGAMENTO', 'FINALIZADO'
      );
  
      CREATE TYPE budget_item_type AS ENUM ('VIDRO', 'ACESSORIO', 'MAO_DE_OBRA');
  
      CREATE TYPE payment_method AS ENUM (
        'PIX', 'DINHEIRO', 'TRANSFERENCIA',
        'CARTAO_DEBITO', 'CARTAO_CREDITO', 'BOLETO'
      );
  
      CREATE TYPE schedule_event_type AS ENUM ('VISIT', 'INSTALL');
  
      CREATE TYPE charge_type AS ENUM (
        'POR_M2', 'POR_UNIDADE', 'VALOR_FIXO', 'POR_METRO_LINEAR'
      );
  
      CREATE TYPE quantity_calc_type AS ENUM (
        'FIXO', 'METRO_LINEAR', 'METRO_QUADRADO', 'POR_FOLHA'
      );
  
      CREATE TYPE team_role AS ENUM (
        'VIDRACEIRO', 'INSTALADOR', 'MEDIDOR', 'AUXILIAR', 'ADMINISTRATIVO'
      );
  
      CREATE TYPE user_role AS ENUM ('ADMIN', 'USER');
    `);
  }

  // ============================================
  // USERS
  // ============================================
  await knex.schema.createTable("users", (table) => {
    table
      .uuid("id")
      .primary()
      .defaultTo(knex.raw("gen_random_uuid()"));
    table.string("name", 255).notNullable();
    table.string("email", 255).unique().notNullable();
    table.string("password_hash", 255).notNullable();
    table
      .specificType("role", "user_role")
      .notNullable()
      .defaultTo("USER");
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
  // CLIENTS
  // ============================================
  await knex.schema.createTable("clients", (table) => {
    table
      .uuid("id")
      .primary()
      .defaultTo(knex.raw("gen_random_uuid()"));
    table.integer("code").nullable().unique();
    table.string("name", 255).notNullable();
    table.string("phone", 20).notNullable();
    table
      .specificType("type", "client_type")
      .notNullable()
      .defaultTo("PF");
    table.string("cpf_cnpj", 255);
    table.string("email", 255);
    table.string("billing_cep", 9);
    table.string("billing_street", 255);
    table.string("billing_number", 20);
    table.string("billing_complement", 100);
    table.string("billing_neighborhood", 100);
    table.string("billing_city", 100);
    table.string("billing_state", 2);
    table
      .timestamp("created_at", { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());
    table
      .timestamp("updated_at", { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());

    table.unique(["phone"]);
  });

  // ============================================
  // CLIENT WORKSITES (Obras para PJ)
  // ============================================
  await knex.schema.createTable("client_worksites", (table) => {
    table
      .uuid("id")
      .primary()
      .defaultTo(knex.raw("gen_random_uuid()"));
    table
      .uuid("client_id")
      .notNullable()
      .references("id")
      .inTable("clients")
      .onDelete("CASCADE");
    table.string("nickname", 255).notNullable();
    table.string("cep", 9);
    table.string("street", 255);
    table.string("number", 20);
    table.string("complement", 100);
    table.string("neighborhood", 100);
    table.string("city", 100);
    table.string("state", 2);
    table.string("contact_name", 255);
    table.string("contact_phone", 20);
    table
      .timestamp("created_at", { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());
  });

  // ============================================
  // CONTACTS (Arquitetos, Engenheiros vinculados)
  // ============================================
  await knex.schema.createTable("contacts", (table) => {
    table
      .uuid("id")
      .primary()
      .defaultTo(knex.raw("gen_random_uuid()"));
    table
      .uuid("client_id")
      .notNullable()
      .references("id")
      .inTable("clients")
      .onDelete("CASCADE");
    table.string("name", 255).notNullable();
    table.string("role", 100);
    table.string("phone", 20);
    table.string("email", 255);
    table.boolean("is_decision_maker").notNullable().defaultTo(false);
    table.boolean("is_technical").notNullable().defaultTo(false);
    table
      .timestamp("created_at", { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());
  });

  // ============================================
  // ATTACHMENTS
  // ============================================
  await knex.schema.createTable("attachments", (table) => {
    table
      .uuid("id")
      .primary()
      .defaultTo(knex.raw("gen_random_uuid()"));
    table
      .uuid("client_id")
      .references("id")
      .inTable("clients")
      .onDelete("SET NULL");
    table.uuid("budget_id"); // FK adicionada depois (budgets ainda não existe)
    table.string("file_url", 500).notNullable();
    table.string("file_type", 50).notNullable();
    table.string("tag", 50);
    table
      .timestamp("created_at", { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());
  });

  // ============================================
  // TEAM MEMBERS
  // ============================================
  await knex.schema.createTable("team_members", (table) => {
    table
      .uuid("id")
      .primary()
      .defaultTo(knex.raw("gen_random_uuid()"));
    table.string("name", 255).notNullable();
    table.string("phone", 20);
    table
      .specificType("role", "team_role")
      .notNullable()
      .defaultTo("INSTALADOR");
    table.string("color", 7).notNullable().defaultTo("#3B82F6");
    table.boolean("is_active").notNullable().defaultTo(true);
    table
      .timestamp("created_at", { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());
  });

  // ============================================
  // CONFIG: GLASS PRICES — DB-004: DECIMAL(10,2)
  // ============================================
  await knex.schema.createTable("glass_prices", (table) => {
    table
      .uuid("id")
      .primary()
      .defaultTo(knex.raw("gen_random_uuid()"));
    table.string("name", 255).notNullable();
    table.string("category", 50).notNullable();
    table.integer("thickness_mm").notNullable();
    table.decimal("cost_price", 10, 2).notNullable();
    table.decimal("sell_price", 10, 2).notNullable();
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
  // CONFIG: ACCESSORIES — DB-004: DECIMAL(10,2)
  // ============================================
  await knex.schema.createTable("accessories", (table) => {
    table
      .uuid("id")
      .primary()
      .defaultTo(knex.raw("gen_random_uuid()"));
    table.string("name", 255).notNullable();
    table.string("category", 50).notNullable();
    table.string("unit", 20).notNullable().defaultTo("un");
    table.decimal("cost_price", 10, 2).notNullable();
    table.decimal("sell_price", 10, 2).notNullable();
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
  // CONFIG: LABOR PRICES — DB-004: DECIMAL(10,2)
  // ============================================
  await knex.schema.createTable("labor_prices", (table) => {
    table
      .uuid("id")
      .primary()
      .defaultTo(knex.raw("gen_random_uuid()"));
    table.string("name", 255).notNullable();
    table
      .specificType("charge_type", "charge_type")
      .notNullable()
      .defaultTo("POR_M2");
    table.decimal("base_price", 10, 2).notNullable();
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
  // CONFIG: PRODUCT TEMPLATES
  // ============================================
  await knex.schema.createTable("product_templates", (table) => {
    table
      .uuid("id")
      .primary()
      .defaultTo(knex.raw("gen_random_uuid()"));
    table.string("name", 255).notNullable();
    table.string("category", 50).notNullable();
    table
      .uuid("default_glass_id")
      .references("id")
      .inTable("glass_prices")
      .onDelete("SET NULL");
    table.boolean("glass_editable").notNullable().defaultTo(true);
    table.boolean("is_active").notNullable().defaultTo(true);
    table
      .timestamp("created_at", { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());
    table
      .timestamp("updated_at", { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());
  });

  await knex.schema.createTable("template_items", (table) => {
    table
      .uuid("id")
      .primary()
      .defaultTo(knex.raw("gen_random_uuid()"));
    table
      .uuid("template_id")
      .notNullable()
      .references("id")
      .inTable("product_templates")
      .onDelete("CASCADE");
    table
      .specificType("item_type", "budget_item_type")
      .notNullable();
    table.uuid("product_id"); // FK para glass_prices, accessories ou labor_prices
    table
      .specificType("quantity_type", "quantity_calc_type")
      .notNullable()
      .defaultTo("FIXO");
    table.decimal("quantity_value", 10, 2).notNullable().defaultTo(1);
    table.boolean("is_required").notNullable().defaultTo(true);
    table.integer("sort_order").notNullable().defaultTo(0);
  });

  // ============================================
  // BUDGETS — DB-004: DECIMAL(10,2)
  // ============================================
  await knex.schema.createTable("budgets", (table) => {
    table
      .uuid("id")
      .primary()
      .defaultTo(knex.raw("gen_random_uuid()"));
    table
      .uuid("client_id")
      .notNullable()
      .references("id")
      .inTable("clients");
    table
      .uuid("worksite_id")
      .references("id")
      .inTable("client_worksites");
    table.integer("number").notNullable();
    table
      .specificType("status", "budget_status")
      .notNullable()
      .defaultTo("EM_ELABORACAO");
    table.integer("validity_days").notNullable().defaultTo(7);
    table
      .string("payment_condition", 100)
      .notNullable()
      .defaultTo("50/50");
    table.string("discount_type", 10); // 'PERCENT' ou 'FIXED'
    table.decimal("discount_value", 10, 2);
    table.decimal("subtotal", 10, 2).notNullable().defaultTo(0);
    table.decimal("total", 10, 2).notNullable().defaultTo(0);
    table.text("obs");
    table
      .timestamp("created_at", { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());
    table
      .timestamp("updated_at", { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());
  });

  // Sequence para numeração de orçamentos
  await knex.raw("CREATE SEQUENCE budget_number_seq START 1");

  // Agora adicionar FK de attachments -> budgets
  await knex.schema.alterTable("attachments", (table) => {
    table
      .foreign("budget_id")
      .references("id")
      .inTable("budgets")
      .onDelete("SET NULL");
  });

  // ============================================
  // BUDGET ITEMS — DB-004: DECIMAL(10,2)
  // ============================================
  await knex.schema.createTable("budget_items", (table) => {
    table
      .uuid("id")
      .primary()
      .defaultTo(knex.raw("gen_random_uuid()"));
    table
      .uuid("budget_id")
      .notNullable()
      .references("id")
      .inTable("budgets")
      .onDelete("CASCADE");
    table
      .specificType("item_type", "budget_item_type")
      .notNullable();
    table.uuid("product_id");
    table.string("description", 500).notNullable();
    table.decimal("quantity", 10, 2).notNullable();
    table.string("unit", 20).notNullable();
    table.decimal("unit_price", 10, 2).notNullable();
    table.decimal("total_price", 10, 2).notNullable();
    table.boolean("is_custom").notNullable().defaultTo(false);
    table.integer("sort_order").notNullable().defaultTo(0);
  });

  // ============================================
  // MEASUREMENTS
  // ============================================
  await knex.schema.createTable("measurements", (table) => {
    table
      .uuid("id")
      .primary()
      .defaultTo(knex.raw("gen_random_uuid()"));
    table
      .uuid("budget_id")
      .notNullable()
      .references("id")
      .inTable("budgets")
      .onDelete("CASCADE");
    table
      .uuid("measurer_id")
      .references("id")
      .inTable("team_members");
    table.decimal("original_width", 8, 2);
    table.decimal("original_height", 8, 2);
    table.decimal("real_width", 8, 2);
    table.decimal("real_height", 8, 2);
    table.decimal("variance_pct", 5, 2);
    table.text("obs");
    table
      .timestamp("created_at", { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());
  });

  await knex.schema.createTable("measurement_photos", (table) => {
    table
      .uuid("id")
      .primary()
      .defaultTo(knex.raw("gen_random_uuid()"));
    table
      .uuid("measurement_id")
      .notNullable()
      .references("id")
      .inTable("measurements")
      .onDelete("CASCADE");
    table.string("photo_url", 500).notNullable();
    table
      .timestamp("created_at", { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());
  });

  // ============================================
  // WORK ORDERS (OS)
  // ============================================
  await knex.schema.createTable("work_orders", (table) => {
    table
      .uuid("id")
      .primary()
      .defaultTo(knex.raw("gen_random_uuid()"));
    table
      .uuid("budget_id")
      .notNullable()
      .references("id")
      .inTable("budgets");
    table.integer("number").notNullable();
    table
      .specificType("status", "order_status")
      .notNullable()
      .defaultTo("AGUARDANDO_COMPRA");
    table.date("scheduled_for");
    table
      .timestamp("created_at", { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());
    table
      .timestamp("updated_at", { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());
  });

  // Sequence para numeração de OS
  await knex.raw("CREATE SEQUENCE order_number_seq START 1");

  await knex.schema.createTable("order_events", (table) => {
    table
      .uuid("id")
      .primary()
      .defaultTo(knex.raw("gen_random_uuid()"));
    table
      .uuid("order_id")
      .notNullable()
      .references("id")
      .inTable("work_orders")
      .onDelete("CASCADE");
    table.specificType("status_from", "order_status");
    table
      .specificType("status_to", "order_status")
      .notNullable();
    table.uuid("user_id").references("id").inTable("users");
    table
      .timestamp("created_at", { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());
  });

  // ============================================
  // PURCHASE LISTS
  // ============================================
  await knex.schema.createTable("purchase_lists", (table) => {
    table
      .uuid("id")
      .primary()
      .defaultTo(knex.raw("gen_random_uuid()"));
    table
      .uuid("order_id")
      .notNullable()
      .references("id")
      .inTable("work_orders")
      .onDelete("CASCADE");
    table
      .timestamp("created_at", { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());
    table.timestamp("sent_at", { useTz: true });
    table.timestamp("purchased_at", { useTz: true });
  });

  await knex.schema.createTable("purchase_items", (table) => {
    table
      .uuid("id")
      .primary()
      .defaultTo(knex.raw("gen_random_uuid()"));
    table
      .uuid("list_id")
      .notNullable()
      .references("id")
      .inTable("purchase_lists")
      .onDelete("CASCADE");
    table.string("product_type", 50).notNullable();
    table.string("product_name", 255).notNullable();
    table.decimal("quantity", 10, 2).notNullable();
    table.string("unit", 20).notNullable();
    table.boolean("is_glass").notNullable().defaultTo(false);
    table.integer("glass_thickness");
    table.string("glass_category", 50);
  });

  // ============================================
  // SCHEDULE EVENTS
  // ============================================
  await knex.schema.createTable("schedule_events", (table) => {
    table
      .uuid("id")
      .primary()
      .defaultTo(knex.raw("gen_random_uuid()"));
    table
      .uuid("order_id")
      .references("id")
      .inTable("work_orders");
    table
      .uuid("budget_id")
      .references("id")
      .inTable("budgets");
    table
      .specificType("event_type", "schedule_event_type")
      .notNullable();
    table.timestamp("start_time", { useTz: true }).notNullable();
    table.timestamp("end_time", { useTz: true }).notNullable();
    table
      .specificType("team_member_ids", "UUID[]")
      .notNullable()
      .defaultTo("{}");
    table.string("address", 500);
    table.text("obs");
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
  // INSTALL COMPLETION
  // ============================================
  await knex.schema.createTable("install_photos", (table) => {
    table
      .uuid("id")
      .primary()
      .defaultTo(knex.raw("gen_random_uuid()"));
    table
      .uuid("order_id")
      .notNullable()
      .references("id")
      .inTable("work_orders")
      .onDelete("CASCADE");
    table.string("photo_url", 500).notNullable();
    table
      .timestamp("taken_at", { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());
    table.decimal("location_lat", 10, 7);
    table.decimal("location_lng", 10, 7);
  });

  await knex.schema.createTable("install_signatures", (table) => {
    table
      .uuid("id")
      .primary()
      .defaultTo(knex.raw("gen_random_uuid()"));
    table
      .uuid("order_id")
      .notNullable()
      .unique()
      .references("id")
      .inTable("work_orders")
      .onDelete("CASCADE");
    table.text("signature_image");
    table.string("signed_by_name", 255);
    table
      .timestamp("signed_at", { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());
    table.boolean("refused").notNullable().defaultTo(false);
    table.text("refusal_reason");
  });

  // ============================================
  // PAYMENTS — DB-004: DECIMAL(10,2)
  // ============================================
  await knex.schema.createTable("payments", (table) => {
    table
      .uuid("id")
      .primary()
      .defaultTo(knex.raw("gen_random_uuid()"));
    table
      .uuid("order_id")
      .references("id")
      .inTable("work_orders");
    table
      .uuid("budget_id")
      .references("id")
      .inTable("budgets");
    table.decimal("amount", 10, 2).notNullable();
    table.string("payment_type", 20).notNullable(); // 'ENTRADA', 'SALDO', 'A_VISTA'
    table
      .specificType("method", "payment_method")
      .notNullable();
    table
      .timestamp("paid_at", { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());
    table.string("receipt_url", 500);
    table
      .timestamp("created_at", { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());
  });

  // ============================================
  // ÍNDICES — DB-002: Índices para WHERE, JOIN, ORDER BY
  // ============================================
  await knex.schema.alterTable("budgets", (table) => {
    table.index("client_id", "idx_budgets_client");
    table.index("status", "idx_budgets_status");
    table.index("number", "idx_budgets_number");
  });

  await knex.schema.alterTable("work_orders", (table) => {
    table.index("budget_id", "idx_work_orders_budget");
    table.index("status", "idx_work_orders_status");
    table.index("number", "idx_work_orders_number");
  });

  await knex.schema.alterTable("schedule_events", (table) => {
    table.index(
      ["start_time", "end_time"],
      "idx_schedule_events_time"
    );
  });

  // Índice GIN para UUID[] (requer SQL raw — tipo de dado PostgreSQL)
  await knex.raw(
    "CREATE INDEX idx_schedule_events_team ON schedule_events USING GIN(team_member_ids)"
  );

  await knex.schema.alterTable("payments", (table) => {
    table.index("order_id", "idx_payments_order");
    table.index("budget_id", "idx_payments_budget");
  });

  await knex.schema.alterTable("attachments", (table) => {
    table.index("client_id", "idx_attachments_client");
    table.index("budget_id", "idx_attachments_budget");
  });

  await knex.schema.alterTable("template_items", (table) => {
    table.index("template_id", "idx_template_items_template");
  });
}

export async function down(knex: Knex): Promise<void> {
  // Drop tables na ordem inversa (respeitando foreign keys)
  await knex.schema.dropTableIfExists("payments");
  await knex.schema.dropTableIfExists("install_signatures");
  await knex.schema.dropTableIfExists("install_photos");
  await knex.schema.dropTableIfExists("schedule_events");
  await knex.schema.dropTableIfExists("purchase_items");
  await knex.schema.dropTableIfExists("purchase_lists");
  await knex.schema.dropTableIfExists("order_events");
  await knex.schema.dropTableIfExists("work_orders");
  await knex.schema.dropTableIfExists("measurement_photos");
  await knex.schema.dropTableIfExists("measurements");
  await knex.schema.dropTableIfExists("budget_items");

  // Remover FK de attachments -> budgets antes de dropar budgets
  await knex.schema.alterTable("attachments", (table) => {
    table.dropForeign(["budget_id"]);
  });

  await knex.schema.dropTableIfExists("budgets");
  await knex.schema.dropTableIfExists("template_items");
  await knex.schema.dropTableIfExists("product_templates");
  await knex.schema.dropTableIfExists("labor_prices");
  await knex.schema.dropTableIfExists("accessories");
  await knex.schema.dropTableIfExists("glass_prices");
  await knex.schema.dropTableIfExists("team_members");
  await knex.schema.dropTableIfExists("attachments");
  await knex.schema.dropTableIfExists("contacts");
  await knex.schema.dropTableIfExists("client_worksites");
  await knex.schema.dropTableIfExists("clients");
  await knex.schema.dropTableIfExists("users");

  // Drop sequences
  await knex.raw("DROP SEQUENCE IF EXISTS order_number_seq");
  await knex.raw("DROP SEQUENCE IF EXISTS budget_number_seq");

  // Drop ENUMs
  await knex.raw("DROP TYPE IF EXISTS user_role");
  await knex.raw("DROP TYPE IF EXISTS team_role");
  await knex.raw("DROP TYPE IF EXISTS quantity_calc_type");
  await knex.raw("DROP TYPE IF EXISTS charge_type");
  await knex.raw("DROP TYPE IF EXISTS schedule_event_type");
  await knex.raw("DROP TYPE IF EXISTS payment_method");
  await knex.raw("DROP TYPE IF EXISTS budget_item_type");
  await knex.raw("DROP TYPE IF EXISTS order_status");
  await knex.raw("DROP TYPE IF EXISTS budget_status");
  await knex.raw("DROP TYPE IF EXISTS client_type");
}
