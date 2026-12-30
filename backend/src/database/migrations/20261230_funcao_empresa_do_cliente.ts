/**
 * Etapa 3b (seção 7.5 do desenho).
 *
 * O pedido público de exclusão de dados (POST /api/gdpr/request-deletion) não
 * tem login, então não tem empresa no contexto. Com a trava ligada, ele não
 * acharia o cliente. Esta função faz só isso: devolve a empresa de um cliente
 * pelo id (um UUID), ou nulo. Cliente apagado (deleted_at) também conta: os
 * dados dele continuam guardados e ele pode pedir a exclusão, como antes.
 * O pedido é gravado depois, dentro da empresa.
 * O link público por empresa fica para a etapa 4.
 *
 * Como as funções da 3a: SECURITY DEFINER, STABLE, search_path fixo, nenhum
 * EXECUTE para PUBLIC e EXECUTE só para o usuário do app.
 */
import type { Knex } from 'knex';

export const FUNCAO_EMPRESA_DO_CLIENTE = 'app_empresa_do_cliente(uuid)';

const USUARIO_DO_APP = 'vidracaria_app';

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    CREATE OR REPLACE FUNCTION app_empresa_do_cliente(p_client_id uuid)
    RETURNS uuid
    LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, pg_temp
    AS $$
      SELECT c.company_id FROM clients c
      WHERE c.id = p_client_id
    $$
  `);
  await knex.raw(`REVOKE ALL ON FUNCTION ${FUNCAO_EMPRESA_DO_CLIENTE} FROM PUBLIC`);
  await knex.raw(`
    DO $$
    BEGIN
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '${USUARIO_DO_APP}') THEN
        GRANT EXECUTE ON FUNCTION ${FUNCAO_EMPRESA_DO_CLIENTE} TO ${USUARIO_DO_APP};
      END IF;
    END
    $$
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw(`DROP FUNCTION IF EXISTS ${FUNCAO_EMPRESA_DO_CLIENTE}`);
}
