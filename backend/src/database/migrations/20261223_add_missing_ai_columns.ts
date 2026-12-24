import type { Knex } from 'knex';

/**
 * Colunas que o código da IA usa e que nenhuma migration criava.
 *
 * Sem elas, num banco novo:
 * - salvar um orçamento com preço sugerido pela IA falhava
 *   (budget_items.ai_log_id não existia);
 * - o registro de aprendizado e o feedback da IA falhavam em silêncio
 *   (ai_learning_logs sem ai_suggestion, feedback, final_value,
 *   rag_document_used, budget_id e updated_at), e a busca RAG não achava nada.
 *
 * Só adiciona o que faltar: é segura em bancos que já tenham alguma coluna.
 */
const logColumns = (knex: Knex): Array<[string, (t: Knex.AlterTableBuilder) => void]> => [
  ['budget_id', (t) => t.uuid('budget_id').nullable()],
  ['ai_suggestion', (t) => t.jsonb('ai_suggestion').nullable()],
  ['final_value', (t) => t.jsonb('final_value').nullable()],
  ['feedback', (t) => t.string('feedback', 20).nullable()],
  ['rag_document_used', (t) => t.jsonb('rag_document_used').nullable()],
  ['updated_at', (t) => t.timestamp('updated_at', { useTz: true }).defaultTo(knex.fn.now())],
];

export async function up(knex: Knex): Promise<void> {
  if (!(await knex.schema.hasColumn('budget_items', 'ai_log_id'))) {
    await knex.schema.alterTable('budget_items', (table) => {
      table.uuid('ai_log_id').nullable();
    });
  }

  if (await knex.schema.hasTable('ai_learning_logs')) {
    for (const [name, add] of logColumns(knex)) {
      if (!(await knex.schema.hasColumn('ai_learning_logs', name))) {
        await knex.schema.alterTable('ai_learning_logs', (table) => add(table));
      }
    }
  }
}

export async function down(knex: Knex): Promise<void> {
  if (await knex.schema.hasColumn('budget_items', 'ai_log_id')) {
    await knex.schema.alterTable('budget_items', (table) => {
      table.dropColumn('ai_log_id');
    });
  }
  if (await knex.schema.hasTable('ai_learning_logs')) {
    for (const [name] of logColumns(knex)) {
      if (await knex.schema.hasColumn('ai_learning_logs', name)) {
        await knex.schema.alterTable('ai_learning_logs', (table) => {
          table.dropColumn(name);
        });
      }
    }
  }
}
