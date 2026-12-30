/**
 * Etapa 2d3 (seções 7.2 e 8 do desenho).
 *
 * 1. Tira o DEFAULT de company_id. A etapa 1 criou a coluna com DEFAULT =
 *    empresa modelo, para o código antigo continuar funcionando. Desde a 2b o
 *    código grava a empresa, então agora gravar sem company_id dá erro, em vez
 *    de cair na empresa modelo sem ninguém ver.
 * 2. Os índices das listas passam a começar por company_id. Os índices antigos
 *    de uma coluna só (data, status, número) saem: os novos cobrem as mesmas
 *    consultas dentro da empresa.
 *
 * O down devolve o DEFAULT nas mesmas tabelas e recria os índices antigos com a
 * definição exata de antes.
 */
import type { Knex } from 'knex';

const MODELO = '00000000-0000-4000-8000-000000000001';

/** As tabelas com DEFAULT em company_id antes desta migration (company_counters nasceu sem). */
export const TABELAS_COM_DEFAULT = [
  'accessories', 'ai_learning_logs', 'attachments', 'audit_logs', 'budget_examples',
  'budget_items', 'budgets', 'client_worksites', 'clients', 'company_settings',
  'consents', 'contacts', 'fiscal_config', 'fiscal_invoices', 'gdpr_requests',
  'glass_prices', 'install_photos', 'install_signatures', 'labor_prices',
  'measurement_photos', 'measurements', 'notifications', 'order_events', 'payments',
  'product_templates', 'purchase_items', 'purchase_lists', 'push_subscriptions',
  'reference_photos', 'schedule_events', 'system_parameters', 'team_members',
  'template_items', 'users', 'work_orders',
] as const;

export const INDICES_NOVOS: ReadonlyArray<{ nome: string; tabela: string; colunas: string[] }> = [
  { nome: 'budgets_created_at_por_empresa', tabela: 'budgets', colunas: ['company_id', 'created_at'] },
  { nome: 'budgets_status_por_empresa', tabela: 'budgets', colunas: ['company_id', 'status'] },
  { nome: 'work_orders_status_por_empresa', tabela: 'work_orders', colunas: ['company_id', 'status'] },
  { nome: 'budget_items_budget_por_empresa', tabela: 'budget_items', colunas: ['company_id', 'budget_id'] },
  { nome: 'schedule_events_time_por_empresa', tabela: 'schedule_events', colunas: ['company_id', 'start_time', 'end_time'] },
  { nome: 'notifications_user_read_por_empresa', tabela: 'notifications', colunas: ['company_id', 'user_id', 'read'] },
  { nome: 'notifications_created_at_por_empresa', tabela: 'notifications', colunas: ['company_id', 'created_at'] },
  { nome: 'audit_logs_created_at_por_empresa', tabela: 'audit_logs', colunas: ['company_id', 'created_at'] },
  { nome: 'ai_learning_logs_created_at_por_empresa', tabela: 'ai_learning_logs', colunas: ['company_id', 'created_at'] },
];

/** Os índices que saem, com a definição de antes (pg_indexes.indexdef). */
export const INDICES_ANTIGOS: ReadonlyArray<{ nome: string; def: string }> = [
  { nome: 'idx_budgets_created_at', def: 'CREATE INDEX idx_budgets_created_at ON public.budgets USING btree (created_at)' },
  { nome: 'idx_budgets_status', def: 'CREATE INDEX idx_budgets_status ON public.budgets USING btree (status)' },
  // Coberto por budgets_company_number_unique (company_id, number), da 2d1.
  { nome: 'idx_budgets_number', def: 'CREATE INDEX idx_budgets_number ON public.budgets USING btree (number)' },
  { nome: 'idx_work_orders_status', def: 'CREATE INDEX idx_work_orders_status ON public.work_orders USING btree (status)' },
  // Coberto por work_orders_company_number_unique (company_id, number), da 2d1.
  { nome: 'idx_work_orders_number', def: 'CREATE INDEX idx_work_orders_number ON public.work_orders USING btree (number)' },
  { nome: 'idx_schedule_events_time', def: 'CREATE INDEX idx_schedule_events_time ON public.schedule_events USING btree (start_time, end_time)' },
  { nome: 'notifications_user_id_read_index', def: 'CREATE INDEX notifications_user_id_read_index ON public.notifications USING btree (user_id, read)' },
  { nome: 'notifications_created_at_index', def: 'CREATE INDEX notifications_created_at_index ON public.notifications USING btree (created_at)' },
  { nome: 'idx_ai_logs_created', def: 'CREATE INDEX idx_ai_logs_created ON public.ai_learning_logs USING btree (created_at)' },
];

export async function up(knex: Knex): Promise<void> {
  for (const tabela of TABELAS_COM_DEFAULT) {
    await knex.raw('ALTER TABLE ?? ALTER COLUMN company_id DROP DEFAULT', [tabela]);
  }
  for (const i of INDICES_NOVOS) {
    await knex.raw(`CREATE INDEX ?? ON ?? (${i.colunas.map(() => '??').join(', ')})`, [i.nome, i.tabela, ...i.colunas]);
  }
  for (const i of INDICES_ANTIGOS) {
    await knex.raw('DROP INDEX IF EXISTS ??', [i.nome]);
  }
}

export async function down(knex: Knex): Promise<void> {
  for (const i of INDICES_ANTIGOS) {
    await knex.raw(i.def.replace(/^CREATE INDEX /, 'CREATE INDEX IF NOT EXISTS '));
  }
  for (const i of INDICES_NOVOS) {
    await knex.raw('DROP INDEX IF EXISTS ??', [i.nome]);
  }
  for (const tabela of TABELAS_COM_DEFAULT) {
    await knex.raw(`ALTER TABLE ?? ALTER COLUMN company_id SET DEFAULT '${MODELO}'::uuid`, [tabela]);
  }
}
