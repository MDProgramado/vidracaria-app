/**
 * Etapa 4 (seções 7.5 e 11 do desenho).
 *
 * O endpoint de push é do navegador e é único no banco. Se a pessoa entra em
 * outra vidraçaria no mesmo navegador, a inscrição nova bate na antiga, que é
 * de outra empresa. Com a trava, o app não enxerga essa linha e a inscrição
 * falha.
 *
 * Esta função faz só isso: apaga as inscrições com aquele endpoint que são de
 * outra empresa que não a do contexto, e devolve quantas apagou. Sem empresa
 * no contexto, não apaga nada e devolve 0.
 *
 * Como as outras: SECURITY DEFINER, search_path fixo, nenhum EXECUTE para
 * PUBLIC e EXECUTE só para o usuário do app. VOLATILE, porque apaga.
 */
import type { Knex } from 'knex';

export const FUNCAO_LIBERAR_ENDPOINT_PUSH = 'app_liberar_endpoint_push(text)';

const USUARIO_DO_APP = 'vidracaria_app';

export async function up(knex: Knex): Promise<void> {
  await knex.raw(`
    CREATE OR REPLACE FUNCTION app_liberar_endpoint_push(p_endpoint text)
    RETURNS integer
    LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = public, pg_temp
    AS $$
    DECLARE
      v_empresa uuid := nullif(current_setting('app.company_id', true), '')::uuid;
      v_apagadas integer;
    BEGIN
      IF v_empresa IS NULL THEN
        RETURN 0;
      END IF;
      DELETE FROM push_subscriptions
      WHERE endpoint = p_endpoint AND company_id <> v_empresa;
      GET DIAGNOSTICS v_apagadas = ROW_COUNT;
      RETURN v_apagadas;
    END
    $$
  `);
  await knex.raw(`REVOKE ALL ON FUNCTION ${FUNCAO_LIBERAR_ENDPOINT_PUSH} FROM PUBLIC`);
  await knex.raw(`
    DO $$
    BEGIN
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '${USUARIO_DO_APP}') THEN
        GRANT EXECUTE ON FUNCTION ${FUNCAO_LIBERAR_ENDPOINT_PUSH} TO ${USUARIO_DO_APP};
      END IF;
    END
    $$
  `);
}

export async function down(knex: Knex): Promise<void> {
  await knex.raw(`DROP FUNCTION IF EXISTS ${FUNCAO_LIBERAR_ENDPOINT_PUSH}`);
}
