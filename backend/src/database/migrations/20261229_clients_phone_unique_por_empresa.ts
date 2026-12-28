import type { Knex } from 'knex';

/**
 * Etapa 2b (seção 7.3 do desenho): o telefone do cliente passa a ser único por
 * empresa. Duas vidraçarias podem ter o mesmo cliente.
 *
 * O down volta ao telefone único no sistema todo. Ele falha se o mesmo telefone
 * já existir em duas empresas. Hoje só existe a empresa modelo, então os dados
 * de produção não mudam.
 */
export async function up(knex: Knex): Promise<void> {
  await knex.schema.alterTable('clients', (t) => {
    t.dropUnique(['phone'], 'clients_phone_unique');
    t.unique(['company_id', 'phone'], { indexName: 'clients_company_phone_unique' });
  });
}

export async function down(knex: Knex): Promise<void> {
  await knex.schema.alterTable('clients', (t) => {
    t.dropUnique(['company_id', 'phone'], 'clients_company_phone_unique');
    t.unique(['phone'], { indexName: 'clients_phone_unique' });
  });
}
