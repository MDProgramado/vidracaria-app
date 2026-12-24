import type { Knex } from 'knex';

/**
 * Fonte 1 de imagens do orçamento: catálogo de fotos de referência (reais,
 * sem IA generativa) mantido pelo dono do negócio. Cada foto tem uma categoria
 * (fachada, esquadria, box, guarda-corpo etc.) e metadados opcionais.
 *
 * Também adiciona ao budget_items as colunas de estado da imagem gerada
 * (Fonte 2 — preview por IA) e a categoria do item usada no casamento com o
 * catálogo de referência.
 */
export async function up(knex: Knex): Promise<void> {
  const hasTable = await knex.schema.hasTable('reference_photos');
  if (!hasTable) {
    await knex.schema.createTable('reference_photos', (table) => {
      table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
      table.string('photo_url', 500).notNullable();
      table.string('category', 50).notNullable().defaultTo('GERAL');
      table.string('material', 100).nullable();
      table.string('width_range', 50).nullable();
      table.string('height_range', 50).nullable();
      table.string('description', 255).nullable();
      table
        .timestamp('created_at', { useTz: true })
        .notNullable()
        .defaultTo(knex.fn.now());
    });

    await knex.schema.alterTable('reference_photos', (table) => {
      table.index('category', 'idx_reference_photos_category');
    });
  }

  const budgetItemsCols = {
    category: await knex.schema.hasColumn('budget_items', 'category'),
    image_gen_status: await knex.schema.hasColumn('budget_items', 'image_gen_status'),
    base_photo_url: await knex.schema.hasColumn('budget_items', 'base_photo_url'),
    generated_image_url: await knex.schema.hasColumn('budget_items', 'generated_image_url'),
    image_gen_error: await knex.schema.hasColumn('budget_items', 'image_gen_error'),
  };

  await knex.schema.alterTable('budget_items', (table) => {
    // Categoria do item usada no casamento com reference_photos e no prompt de IA.
    if (!budgetItemsCols.category) {
      table.string('category', 50).nullable();
    }
    // Estado da imagem (Fonte 2): sem_geracao -> gerando -> pendente_aprovacao -> aprovado / descartado
    if (!budgetItemsCols.image_gen_status) {
      table.string('image_gen_status', 30).notNullable().defaultTo('sem_geracao');
    }
    // Foto real do ambiente anexada (base da edição de imagem).
    if (!budgetItemsCols.base_photo_url) {
      table.string('base_photo_url', 500).nullable();
    }
    // Resultado da geração aprovado — persistido, nunca regenerado a cada exportação.
    if (!budgetItemsCols.generated_image_url) {
      table.string('generated_image_url', 500).nullable();
    }
    // Mensagem de erro de geração (exibida de forma discreta).
    if (!budgetItemsCols.image_gen_error) {
      table.string('image_gen_error', 500).nullable();
    }
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('budget_items', (table) => {
    table.dropColumn('image_gen_error');
    table.dropColumn('generated_image_url');
    table.dropColumn('base_photo_url');
    table.dropColumn('image_gen_status');
    table.dropColumn('category');
  });

  const hasTable = await knex.schema.hasTable('reference_photos');
  if (hasTable) {
    await knex.schema.dropTableIfExists('reference_photos');
  }
}
