-- Conferência da trava do banco (etapa 3b).
-- Roda com o superusuário, numa transação que termina em ROLLBACK: não muda nada.
-- Devolve uma linha por tabela com company_id:
--   total_da_modelo  linhas da empresa modelo, contadas pelo superusuário;
--   app_com_empresa  as mesmas linhas, vistas pelo usuário do app com a empresa modelo;
--   app_sem_empresa  o que o usuário do app vê sem empresa (tem de ser 0);
--   trava            t quando a tabela tem a RLS ligada e a política isolamento_empresa;
--   ok               t quando há trava, as duas primeiras contagens batem e a terceira é 0.
-- Sem a coluna trava, uma tabela vazia passaria (0 = 0) mesmo sem a política.
-- Usado por scripts/db-testar-trava-na-copia.sh e pelo teste conferirTrava.test.ts.
BEGIN;

CREATE TEMP TABLE conferencia_trava ON COMMIT DROP AS
SELECT c.table_name::text AS tabela,
       (xpath('/row/n/text()', query_to_xml(
          format('SELECT count(*) AS n FROM public.%I WHERE company_id = %L',
                 c.table_name, '00000000-0000-4000-8000-000000000001'),
          false, true, '')))[1]::text::bigint AS total_da_modelo,
       NULL::bigint AS app_com_empresa,
       NULL::bigint AS app_sem_empresa,
       (SELECT k.relrowsecurity
          FROM pg_class k
         WHERE k.oid = format('public.%I', c.table_name)::regclass)
       AND EXISTS (SELECT 1 FROM pg_policies p
                    WHERE p.schemaname = 'public'
                      AND p.tablename = c.table_name
                      AND p.policyname = 'isolamento_empresa') AS trava
  FROM information_schema.columns c
  JOIN information_schema.tables t
    ON t.table_schema = c.table_schema AND t.table_name = c.table_name
 WHERE c.table_schema = 'public'
   AND c.column_name = 'company_id'
   AND t.table_type = 'BASE TABLE';

GRANT SELECT, UPDATE ON conferencia_trava TO vidracaria_app;

SET LOCAL ROLE vidracaria_app;

SELECT set_config('app.company_id', '00000000-0000-4000-8000-000000000001', true) IS NOT NULL AS com_empresa;
UPDATE conferencia_trava
   SET app_com_empresa = (xpath('/row/n/text()', query_to_xml(
         format('SELECT count(*) AS n FROM public.%I', tabela), false, true, '')))[1]::text::bigint;

SELECT set_config('app.company_id', '', true) IS NOT NULL AS sem_empresa;
UPDATE conferencia_trava
   SET app_sem_empresa = (xpath('/row/n/text()', query_to_xml(
         format('SELECT count(*) AS n FROM public.%I', tabela), false, true, '')))[1]::text::bigint;

RESET ROLE;

SELECT tabela, total_da_modelo, app_com_empresa, app_sem_empresa, trava,
       (trava AND total_da_modelo = app_com_empresa AND app_sem_empresa = 0) AS ok
  FROM conferencia_trava
 ORDER BY ok, tabela;

ROLLBACK;
