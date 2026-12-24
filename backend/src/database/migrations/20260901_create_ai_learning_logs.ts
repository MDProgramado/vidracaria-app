import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  await knex.schema.createTable('ai_learning_logs', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table.text('interaction_text').nullable();
    table.jsonb('extracted_params').nullable();
    table.jsonb('suggested_prices').nullable();
    table.jsonb('final_prices').nullable();
    table.string('feedback_type', 20).nullable();
    table.decimal('error_delta', 10, 2).nullable();
    table.string('confidence', 10).nullable();
    table.timestamp('created_at', { useTz: true }).defaultTo(knex.fn.now());
  });

  await knex.schema.alterTable('ai_learning_logs', (table) => {
    table.index('created_at', 'idx_ai_logs_created');
    table.index('feedback_type', 'idx_ai_logs_feedback');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('ai_learning_logs');
}