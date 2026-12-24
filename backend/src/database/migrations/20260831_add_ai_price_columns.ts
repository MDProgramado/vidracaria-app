import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // Colunas para marcar itens de orçamento com preço sugerido pela IA.
  // `ai_suggested`: true quando o preço foi preenchido automaticamente pela IA
  // (porque a tabela de preços estava vazia e ainda não foi revisado pelo vidraceiro).
  // `confidence`: nível de confiança da sugestão ("high" | "medium" | "low").
  await knex.schema.alterTable('budget_items', (table) => {
    table.boolean('ai_suggested').notNullable().defaultTo(false);
    table.string('confidence', 10).nullable();
  });

  // Parâmetro de perfil de preço da vidraçaria (Econômico / Padrão / Premium).
  const exists = await knex('system_parameters').where('key', 'price_profile').first();
  if (!exists) {
    await knex('system_parameters').insert({
      key: 'price_profile',
      value: JSON.stringify('PADRAO'),
      description: 'Perfil de preço da vidraçaria usado nas sugestões de IA (ECONOMICO | PADRAO | PREMIUM)',
    });
  }
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('budget_items', (table) => {
    table.dropColumn('ai_suggested');
    table.dropColumn('confidence');
  });
  await knex('system_parameters').where('key', 'price_profile').del();
}
