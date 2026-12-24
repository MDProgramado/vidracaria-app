import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // Coluna de confiança da sugestão de IA nos itens de orçamento.
  // (nome canônico: ai_confidence; o legado 'confidence' segue compatível)
  const hasBudgetConf = await knex.schema.hasColumn('budget_items', 'ai_confidence');
  if (!hasBudgetConf) {
    await knex.schema.alterTable('budget_items', (table) => {
      table.string('ai_confidence', 10).nullable();
    });
  }

  // Perfil de preço da vidraçaria (ECONOMICO | PADRAO | PREMIUM).
  const hasProfile = await knex.schema.hasColumn('company_settings', 'price_profile');
  if (!hasProfile) {
    await knex.schema.alterTable('company_settings', (table) => {
      table.string('price_profile', 20).notNullable().defaultTo('PADRAO');
    });
  }
}

export async function down(knex: Knex): Promise<void> {
  const hasBudgetConf = await knex.schema.hasColumn('budget_items', 'ai_confidence');
  if (hasBudgetConf) {
    await knex.schema.alterTable('budget_items', (table) => {
      table.dropColumn('ai_confidence');
    });
  }
  const hasProfile = await knex.schema.hasColumn('company_settings', 'price_profile');
  if (hasProfile) {
    await knex.schema.alterTable('company_settings', (table) => {
      table.dropColumn('price_profile');
    });
  }
}
