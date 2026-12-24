import type { Knex } from 'knex';

export async function up(knex: Knex): Promise<void> {
  // ============================================
  // FISCAL CONFIG — configuração fiscal da empresa
  // ============================================
  await knex.schema.createTable('fiscal_config', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));
    table
      .uuid('company_id')
      .nullable()
      .references('id')
      .inTable('company_settings')
      .onDelete('SET NULL');

    // Regime tributário
    table
      .enum('regime_tributario', ['MEI', 'SIMPLES', 'PRESUMIDO', 'REAL'])
      .nullable();

    // Ambiente de emissão
    table
      .enum('ambiente', ['homologacao', 'producao'])
      .defaultTo('homologacao');

    // Certificado digital
    table.string('certificado_digital_path', 500).nullable();
    table.string('certificado_password', 500).nullable(); // armazenar cifrado em produção

    // Dados fiscais de operação
    table.string('natureza_operacao', 255).nullable();
    table.string('cfop_default', 10).nullable();
    table.string('cst_csosn', 10).nullable();

    // NCMs por categoria de produto
    table.string('ncm_vidro', 20).nullable();
    table.string('ncm_box', 20).nullable();
    table.string('ncm_acessorios', 20).nullable();

    // Complementos fiscais
    table.string('cest', 20).nullable();
    table.string('origem_mercadoria', 5).nullable();

    // RPS para NFS-e
    table.string('rps_serie', 10).nullable();
    table.integer('rps_lote').nullable();

    table
      .timestamp('created_at', { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());
    table
      .timestamp('updated_at', { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());
  });

  // ============================================
  // FISCAL INVOICES — notas fiscais emitidas
  // ============================================
  await knex.schema.createTable('fiscal_invoices', (table) => {
    table.uuid('id').primary().defaultTo(knex.raw('gen_random_uuid()'));

    table
      .uuid('order_id')
      .nullable()
      .references('id')
      .inTable('work_orders')
      .onDelete('SET NULL');

    table
      .enum('invoice_type', ['NFS-e', 'NFe', 'NFC-e'])
      .notNullable()
      .defaultTo('NFS-e');

    table.string('invoice_number', 50).nullable();
    table.string('invoice_series', 10).nullable();

    table
      .enum('status', ['PENDENTE', 'EMITIDA', 'CANCELADA', 'REJEITADA'])
      .notNullable()
      .defaultTo('PENDENTE');

    // URLs dos documentos
    table.string('xml_url', 500).nullable();
    table.string('danfe_url', 500).nullable();

    // Valores
    table.decimal('valor_total', 14, 2).nullable();
    table.decimal('valor_impostos', 14, 2).nullable();

    // Mensagem de erro do provedor (quando status = REJEITADA)
    table.text('error_message').nullable();

    // Datas
    table.timestamp('issued_at', { useTz: true }).nullable();
    table
      .timestamp('created_at', { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());
    table
      .timestamp('updated_at', { useTz: true })
      .notNullable()
      .defaultTo(knex.fn.now());

    // Soft delete
    table.timestamp('deleted_at', { useTz: true }).nullable();
  });

  // Índices para pesquisa eficiente
  await knex.schema.table('fiscal_invoices', (table) => {
    table.index(['order_id'], 'idx_fiscal_invoices_order_id');
    table.index(['status'], 'idx_fiscal_invoices_status');
    table.index(['deleted_at'], 'idx_fiscal_invoices_deleted_at');
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.dropTableIfExists('fiscal_invoices');
  await knex.schema.dropTableIfExists('fiscal_config');
}
