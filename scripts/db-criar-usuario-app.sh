#!/usr/bin/env bash
# Cria (ou atualiza) o usuário do banco que o backend usa, SEM superusuário.
# Ele só lê e grava dados: não cria tabelas, não cria usuários e não roda
# comandos no servidor. O superusuário (DB_USER) fica só para o dono do
# sistema: migrations ("docker compose --profile tools run --rm migrate")
# e manutenção.
#
# Uso, na pasta do projeto, com o banco rodando:
#   bash scripts/db-criar-usuario-app.sh
#   docker compose up -d backend
#
# Pode rodar de novo sem problema: só reaplica as permissões.
set -euo pipefail
cd "$(dirname "$0")/.."

ENV_FILE=${ENV_FILE:-.env}
DB_CONTAINER=${DB_CONTAINER:-vidracaria-db}

[ -f "$ENV_FILE" ] || { echo "Arquivo $ENV_FILE não encontrado."; exit 1; }

read_env() { grep -E "^$1=" "$ENV_FILE" | tail -n 1 | cut -d= -f2- || true; }
set_env() {
  # Troca a linha se existir (mesmo vazia); senão, acrescenta no fim.
  if grep -qE "^$1=" "$ENV_FILE"; then
    sed -i "s|^$1=.*|$1=$2|" "$ENV_FILE"
  else
    printf '%s=%s\n' "$1" "$2" >> "$ENV_FILE"
  fi
}

APP_USER=$(read_env APP_DB_USER)
APP_PASS=$(read_env APP_DB_PASSWORD)

if [ -z "$APP_USER" ]; then
  APP_USER=vidracaria_app
  set_env APP_DB_USER "$APP_USER"
fi
if [ -z "$APP_PASS" ]; then
  APP_PASS=$(head -c 24 /dev/urandom | od -An -tx1 | tr -d ' \n')
  set_env APP_DB_PASSWORD "$APP_PASS"
  echo "Senha nova gerada e gravada em $ENV_FILE (não mostrada)."
fi

# Só caracteres seguros: o nome entra no SQL e a senha entra na DATABASE_URL.
[[ "$APP_USER" =~ ^[a-z_][a-z0-9_]*$ ]] || { echo "APP_DB_USER inválido (use a-z, 0-9 e _)."; exit 1; }
[[ "$APP_PASS" =~ ^[A-Za-z0-9_-]{16,}$ ]] || { echo "APP_DB_PASSWORD inválida (mín. 16, só letras, números, _ e -)."; exit 1; }

docker exec -i "$DB_CONTAINER" sh -c 'psql -v ON_ERROR_STOP=1 -q -U "$POSTGRES_USER" -d "$POSTGRES_DB"' <<SQL
DO \$\$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = '$APP_USER') THEN
    CREATE ROLE $APP_USER LOGIN;
  END IF;
  EXECUTE format('GRANT CONNECT ON DATABASE %I TO %I', current_database(), '$APP_USER');
END
\$\$;
ALTER ROLE $APP_USER WITH LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS PASSWORD '$APP_PASS';

GRANT USAGE ON SCHEMA public TO $APP_USER;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO $APP_USER;
GRANT USAGE, SELECT, UPDATE ON ALL SEQUENCES IN SCHEMA public TO $APP_USER;
-- Os admins da plataforma (etapa 5): o app só lê; quem grava é o superusuário.
-- A tabela só existe depois das migrations.
DO \$\$
BEGIN
  IF to_regclass('platform_admins') IS NOT NULL THEN
    REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON platform_admins FROM $APP_USER;
  END IF;
END
\$\$;

-- Funções do banco para o login, a renovação e o e-mail único (etapa 3a).
-- Só existem depois das migrations; numa instalação nova, rode o script de novo
-- depois do migrate.
DO \$\$
BEGIN
  IF to_regprocedure('app_usuario_para_login(text)') IS NOT NULL THEN
    GRANT EXECUTE ON FUNCTION app_usuario_para_login(text), app_usuario_por_id(uuid), app_email_em_uso(text,uuid) TO $APP_USER;
  END IF;
  -- Libera o endpoint de push que o navegador usou em outra empresa (etapa 4).
  IF to_regprocedure('app_liberar_endpoint_push(text)') IS NOT NULL THEN
    GRANT EXECUTE ON FUNCTION app_liberar_endpoint_push(text) TO $APP_USER;
  END IF;
END
\$\$;

-- Tabelas e sequências criadas depois pelas migrations (rodadas pelo
-- superusuário) já nascem com as mesmas permissões.
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO $APP_USER;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT USAGE, SELECT, UPDATE ON SEQUENCES TO $APP_USER;
SQL

echo "Usuário $APP_USER pronto (sem superusuário)."
echo "Agora rode: docker compose up -d backend"
