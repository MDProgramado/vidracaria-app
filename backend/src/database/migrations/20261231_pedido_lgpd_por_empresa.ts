/**
 * Etapa 4 (seção 7.5 do desenho): o pedido público de exclusão de dados é por
 * empresa. O link leva o id da vidraçaria e o pedido nasce nela, sem cliente
 * ligado, com o contato que a pessoa deixou. O ADMIN liga o pedido a um
 * cliente depois.
 *
 * Por isso sai a função app_empresa_do_cliente (etapa 3b): ela achava a
 * empresa de qualquer cliente pelo id, e o sistema não procura mais o cliente
 * em várias empresas.
 *
 * O down apaga os pedidos sem cliente (a coluna volta a ser obrigatória) e
 * recria a função como a migration 20261230_funcao_empresa_do_cliente fazia.
 */
import type { Knex } from 'knex';
import { FUNCAO_EMPRESA_DO_CLIENTE, up as recriarFuncaoEmpresaDoCliente } from './20261230_funcao_empresa_do_cliente';

export async function up(knex: Knex): Promise<void> {
  await knex.raw('ALTER TABLE gdpr_requests ALTER COLUMN client_id DROP NOT NULL');
  await knex.schema.alterTable('gdpr_requests', (table) => {
    table.string('contact_name', 120);
    table.string('contact_phone', 30);
    table.string('contact_email', 255);
    table.text('message');
  });
  await knex.raw(`DROP FUNCTION IF EXISTS ${FUNCAO_EMPRESA_DO_CLIENTE}`);
}

export async function down(knex: Knex): Promise<void> {
  await knex('gdpr_requests').whereNull('client_id').del();
  await knex.raw('ALTER TABLE gdpr_requests ALTER COLUMN client_id SET NOT NULL');
  await knex.schema.alterTable('gdpr_requests', (table) => {
    table.dropColumn('contact_name');
    table.dropColumn('contact_phone');
    table.dropColumn('contact_email');
    table.dropColumn('message');
  });
  await recriarFuncaoEmpresaDoCliente(knex);
}
