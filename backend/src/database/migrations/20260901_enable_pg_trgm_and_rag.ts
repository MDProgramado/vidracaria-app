import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // Habilitar extensão pg_trgm (apenas PostgreSQL)
  await knex.raw('CREATE EXTENSION IF NOT EXISTS pg_trgm');

  // Adicionar colunas de busca (se não existirem)
  if (!(await knex.schema.hasColumn('budgets', 'search_text'))) {
    await knex.schema.alterTable('budgets', (table) => {
      table.text('search_text').nullable();
    });
  }

  if (!(await knex.schema.hasColumn('budget_items', 'search_text'))) {
    await knex.schema.alterTable('budget_items', (table) => {
      table.text('search_text').nullable();
    });
  }

  if (!(await knex.schema.hasColumn('ai_learning_logs', 'search_text'))) {
    await knex.schema.alterTable('ai_learning_logs', (table) => {
      table.text('search_text').nullable();
    });
  }

  // Criar índices GIN para busca por similaridade
  await knex.raw(
    'CREATE INDEX IF NOT EXISTS idx_budgets_search_text ON budgets USING gin (search_text gin_trgm_ops)'
  );
  await knex.raw(
    'CREATE INDEX IF NOT EXISTS idx_budget_items_search_text ON budget_items USING gin (search_text gin_trgm_ops)'
  );
  await knex.raw(
    'CREATE INDEX IF NOT EXISTS idx_ai_learning_logs_search_text ON ai_learning_logs USING gin (search_text gin_trgm_ops)'
  );
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw('DROP INDEX IF EXISTS idx_budgets_search_text');
  await knex.raw('DROP INDEX IF EXISTS idx_budget_items_search_text');
  await knex.raw('DROP INDEX IF EXISTS idx_ai_learning_logs_search_text');

  if (await knex.schema.hasColumn('budgets', 'search_text')) {
    await knex.schema.alterTable('budgets', (table) => {
      table.dropColumn('search_text');
    });
  }
  if (await knex.schema.hasColumn('budget_items', 'search_text')) {
    await knex.schema.alterTable('budget_items', (table) => {
      table.dropColumn('search_text');
    });
  }
  if (await knex.schema.hasColumn('ai_learning_logs', 'search_text')) {
    await knex.schema.alterTable('ai_learning_logs', (table) => {
      table.dropColumn('search_text');
    });
  }
}