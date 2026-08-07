import type { Knex } from "knex";

export async function up(knex: Knex): Promise<void> {
  // Enum para o status das requisições GDPR
  if (knex.client.config.client === 'pg') {
    await knex.raw(`
      CREATE TYPE gdpr_request_status AS ENUM ('PENDING', 'PROCESSED', 'REJECTED');
    `);
  }

  // Tabela para rastreamento de consentimentos
  await knex.schema.createTable("consents", (table) => {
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
    table.string("type", 100).notNullable(); // ex: 'PRIVACY_POLICY'
    table
      .timestamp("granted_at", { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());
    table.string("ip_address", 45); // IPv4 ou IPv6
  });

  // Tabela para solicitações de deleção (LGPD/GDPR)
  await knex.schema.createTable("gdpr_requests", (table) => {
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
    table
      .specificType("status", "gdpr_request_status")
      .notNullable()
      .defaultTo("PENDING");
    table
      .timestamp("requested_at", { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());
    table.timestamp("processed_at", { useTz: true });
    table.uuid("processed_by").references("id").inTable("users"); // Admin que processou
  });

  // Índices para busca
  await knex.schema.alterTable("gdpr_requests", (table) => {
    table.index("client_id", "idx_gdpr_requests_client");
    table.index("status", "idx_gdpr_requests_status");
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists("gdpr_requests");
  await knex.schema.dropTableIfExists("consents");
  
  if (knex.client.config.client === 'pg') {
    await knex.raw("DROP TYPE IF EXISTS gdpr_request_status");
  }
}
