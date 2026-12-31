-- Apaga os dados de teste. Mantém preços, modelos e parâmetros.
--
-- Sem BEGIN/COMMIT: quem chama abre a transação (scripts/limpar-dados-teste.sh
-- usa "psql -1"; o teste usa uma transação do Knex desfeita no fim).
--
-- A lista é das tabelas que FICAM. Qualquer outra tabela de "public" é
-- apagada, inclusive as que surgirem no futuro.
--
-- RESTRICT (e nunca CASCADE): se uma tabela que fica tiver chave estrangeira
-- para uma que sai, o TRUNCATE falha e nada é apagado.
DO $$
DECLARE
  manter text[] := array[
    'glass_prices', 'accessories', 'labor_prices', 'product_templates',
    'template_items', 'budget_examples', 'system_parameters', 'company_settings',
    'companies', 'knex_migrations', 'knex_migrations_lock',
    -- Etapa 5: os admins da plataforma nunca saem na limpeza.
    'platform_admins'
  ];
  lista text;
BEGIN
  SELECT string_agg(format('%I', table_name), ', ' ORDER BY table_name) INTO lista
  FROM information_schema.tables
  WHERE table_schema = 'public'
    AND table_type = 'BASE TABLE'
    AND table_name <> ALL (manter);

  IF lista IS NOT NULL THEN
    EXECUTE 'TRUNCATE ' || lista || ' RESTART IDENTITY RESTRICT';
  END IF;
END $$;

-- Dados da empresa voltam ao padrão (os mesmos da migration 003).
DELETE FROM company_settings;
INSERT INTO company_settings (company_id, name, phone)
VALUES ('00000000-0000-4000-8000-000000000001', 'Minha Vidraçaria', '(00) 00000-0000');

-- Numeração de orçamento, OS e código de cliente recomeça do 1.
ALTER SEQUENCE IF EXISTS budget_number_seq RESTART WITH 1;
ALTER SEQUENCE IF EXISTS order_number_seq RESTART WITH 1;
ALTER SEQUENCE IF EXISTS client_code_seq RESTART WITH 1;
