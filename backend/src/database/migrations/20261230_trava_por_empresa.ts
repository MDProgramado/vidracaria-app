/**
 * Etapa 3b (seções 7.5 e 8 do desenho, passo 3 da migração).
 *
 * Liga a trava do banco (RLS) em toda tabela com company_id. A política deixa
 * ver e gravar só as linhas da empresa de app.company_id, que o app define em
 * cada transação desde a 3a (shared/empresaNoBanco.ts). Sem app.company_id, a
 * política não devolve nenhuma linha e recusa gravações: na dúvida, o banco
 * fecha.
 *
 * Vale para o usuário do app (vidracaria_app), que não é dono das tabelas e não
 * tem BYPASSRLS. O dono e o superusuário passam por cima (migrations, seeds,
 * db-backup), por isso não há FORCE ROW LEVEL SECURITY.
 *
 * O down apaga as políticas e desliga a trava.
 */
import type { Knex } from 'knex';

export const TABELAS_COM_TRAVA = [
  'accessories',
  'ai_learning_logs',
  'attachments',
  'audit_logs',
  'budget_examples',
  'budget_items',
  'budgets',
  'client_worksites',
  'clients',
  'company_counters',
  'company_settings',
  'consents',
  'contacts',
  'fiscal_config',
  'fiscal_invoices',
  'gdpr_requests',
  'glass_prices',
  'install_photos',
  'install_signatures',
  'labor_prices',
  'measurement_photos',
  'measurements',
  'notifications',
  'order_events',
  'payments',
  'product_templates',
  'purchase_items',
  'purchase_lists',
  'push_subscriptions',
  'reference_photos',
  'schedule_events',
  'system_parameters',
  'team_members',
  'template_items',
  'users',
  'work_orders',
] as const;

const EMPRESA_DA_TRANSACAO = "nullif(current_setting('app.company_id', true), '')::uuid";

export async function up(knex: Knex): Promise<void> {
  for (const tabela of TABELAS_COM_TRAVA) {
    await knex.raw('ALTER TABLE ?? ENABLE ROW LEVEL SECURITY', [tabela]);
    await knex.raw(
      `CREATE POLICY isolamento_empresa ON ??
         USING (company_id = ${EMPRESA_DA_TRANSACAO})
         WITH CHECK (company_id = ${EMPRESA_DA_TRANSACAO})`,
      [tabela],
    );
  }
}

export async function down(knex: Knex): Promise<void> {
  for (const tabela of TABELAS_COM_TRAVA) {
    await knex.raw('DROP POLICY IF EXISTS isolamento_empresa ON ??', [tabela]);
    await knex.raw('ALTER TABLE ?? DISABLE ROW LEVEL SECURITY', [tabela]);
  }
}
