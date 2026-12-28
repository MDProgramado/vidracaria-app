import type { Knex } from 'knex';

/**
 * Etapa 1 do SaaS (docs/superpowers/specs/2026-12-24-saas-multiempresa-design.md,
 * seções 7.1 e 7.2): tabela companies, empresa modelo e company_id em todas as
 * tabelas de dados.
 *
 * O company_id nasce com DEFAULT = empresa modelo. Assim o código de hoje, que
 * ainda não sabe de empresa, continua gravando sem mudar nada, e o que já existe
 * fica na empresa modelo. A etapa 2 tira o DEFAULT quando o código passar a
 * gravar a empresa da requisição.
 *
 * No Postgres 11 ou mais novo, ADD COLUMN com DEFAULT constante preenche as
 * linhas que já existem sem reescrever a tabela. Por isso não precisa do
 * caminho "aceitar nulo → preencher → NOT NULL": o resultado é o mesmo.
 */

// Mesmo valor de TEMPLATE_COMPANY_ID em src/shared/companies.ts. Repetido de
// propósito: migration é histórico e não importa código do app.
const MODELO = '00000000-0000-4000-8000-000000000001';

const TABELAS = [
  'accessories',
  'ai_learning_logs',
  'attachments',
  'audit_logs',
  'budget_examples',
  'budget_items',
  'budgets',
  'client_worksites',
  'clients',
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
];

// Ações da plataforma que não são de empresa nenhuma (seção 7.2).
const ACEITA_NULO = ['audit_logs'];

// Tabelas grandes que ganham índice por empresa (seção 7.2).
const COM_INDICE = ['budgets', 'budget_items', 'work_orders', 'clients', 'payments', 'schedule_events', 'audit_logs'];

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    CREATE TABLE companies (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      name varchar(200) NOT NULL,
      cnpj varchar(18),
      status varchar(20) NOT NULL DEFAULT 'ATIVA'
        CONSTRAINT companies_status_valido CHECK (status IN ('ATIVA', 'BLOQUEADA')),
      blocked_reason text,
      is_template boolean NOT NULL DEFAULT false,
      created_at timestamptz NOT NULL DEFAULT now(),
      updated_at timestamptz NOT NULL DEFAULT now(),
      deleted_at timestamptz,
      -- A empresa modelo não pode ser bloqueada nem apagada (seção 7.1).
      CONSTRAINT companies_modelo_sempre_ativa
        CHECK (NOT is_template OR (status = 'ATIVA' AND deleted_at IS NULL))
    )
  `);
  await knex.raw('CREATE UNIQUE INDEX companies_um_modelo ON companies (is_template) WHERE is_template');
  await knex.raw(`INSERT INTO companies (id, name, is_template) VALUES (?, 'Modelo da plataforma', true)`, [MODELO]);

  // fiscal_config já tinha uma coluna company_id, apontando para a linha de
  // company_settings. Ela passa a se chamar company_settings_id, para que
  // company_id queira dizer a mesma coisa em todas as tabelas.
  await knex.raw('ALTER TABLE fiscal_config RENAME COLUMN company_id TO company_settings_id');
  await knex.raw(
    'ALTER TABLE fiscal_config RENAME CONSTRAINT fiscal_config_company_id_foreign TO fiscal_config_company_settings_id_foreign',
  );

  for (const tabela of TABELAS) {
    const notNull = ACEITA_NULO.includes(tabela) ? '' : ' NOT NULL';
    await knex.raw(
      `ALTER TABLE ?? ADD COLUMN company_id uuid${notNull} DEFAULT '${MODELO}'::uuid
         REFERENCES companies (id) ON DELETE RESTRICT`,
      [tabela],
    );
  }

  for (const tabela of COM_INDICE) {
    await knex.raw('CREATE INDEX ?? ON ?? (company_id)', [`${tabela}_company_id_idx`, tabela]);
  }

  await knex.raw(
    'ALTER TABLE company_settings ADD CONSTRAINT company_settings_company_id_unique UNIQUE (company_id)',
  );
  await knex.raw('ALTER TABLE system_parameters DROP CONSTRAINT system_parameters_pkey');
  await knex.raw('ALTER TABLE system_parameters ADD CONSTRAINT system_parameters_pkey PRIMARY KEY (company_id, key)');
}

/**
 * Só funciona enquanto existir uma empresa só: com duas, system_parameters pode
 * ter a mesma key duas vezes e a chave primária antiga não volta.
 */
export async function down(knex: Knex): Promise<void> {
  await knex.raw('ALTER TABLE system_parameters DROP CONSTRAINT system_parameters_pkey');
  await knex.raw('ALTER TABLE system_parameters ADD CONSTRAINT system_parameters_pkey PRIMARY KEY (key)');
  await knex.raw('ALTER TABLE company_settings DROP CONSTRAINT company_settings_company_id_unique');

  for (const tabela of COM_INDICE) {
    await knex.raw('DROP INDEX IF EXISTS ??', [`${tabela}_company_id_idx`]);
  }
  for (const tabela of [...TABELAS].reverse()) {
    await knex.raw('ALTER TABLE ?? DROP COLUMN company_id', [tabela]);
  }
  await knex.raw(
    'ALTER TABLE fiscal_config RENAME CONSTRAINT fiscal_config_company_settings_id_foreign TO fiscal_config_company_id_foreign',
  );
  await knex.raw('ALTER TABLE fiscal_config RENAME COLUMN company_settings_id TO company_id');
  await knex.raw('DROP TABLE companies');
}
