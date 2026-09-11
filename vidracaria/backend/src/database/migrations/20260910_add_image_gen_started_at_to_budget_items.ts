import type { Knex } from 'knex';

/**
 * Coluna image_gen_started_at em budget_items: registra quando a geração de
 * imagem (Fonte 2) iniciou. Usada pelo sweep de recuperação (recoverStaleGenerating)
 * para detectar itens presos em "gerando" além do timeout e voltá-los a
 * erro_geracao (fallback Fonte 1) — evita o polling infinito na tela do orçamento.
 */
export async function up(knex: Knex): Promise<void> {
  const hasColumn = await knex.schema.hasColumn('budget_items', 'image_gen_started_at');
  if (!hasColumn) {
    await knex.schema.alterTable('budget_items', (table) => {
      table.timestamp('image_gen_started_at', { useTz: true }).nullable();
    });
  }
}

export async function down(knex: Knex): Promise<void> {
  const hasColumn = await knex.schema.hasColumn('budget_items', 'image_gen_started_at');
  if (hasColumn) {
    await knex.schema.alterTable('budget_items', (table) => {
      table.dropColumn('image_gen_started_at');
    });
  }
}