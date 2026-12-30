#!/usr/bin/env bash
# Testa a trava do banco (etapa 3b) numa cópia do banco de produção, antes de
# rodar a migração de verdade (seção 11 do desenho).
#
# 1. Cria o banco vidracaria_copia_trava e restaura nele o backup informado.
# 2. Roda as migrations nele (com o superusuário, pelo container migrate).
# 3. Roda scripts/sql/conferir-trava.sql: para cada tabela, o que o usuário do
#    app vê com a empresa modelo tem de bater com o total, e sem empresa tem de
#    dar 0.
# 4. Apaga a cópia, sempre, mesmo se algo falhar.
#
# Uso, na pasta do projeto, com o banco rodando:
#   bash scripts/db-testar-trava-na-copia.sh /root/backups-manuais/<backup>.dump
#
# Não lê o .env e não mostra senha: usa o usuário do próprio container do banco.
set -euo pipefail
cd "$(dirname "$0")/.."

DUMP=${1:-}
DB_CONTAINER=${DB_CONTAINER:-vidracaria-db}
COPIA=vidracaria_copia_trava

if [ -z "$DUMP" ] || [ ! -f "$DUMP" ]; then
  echo "Uso: bash scripts/db-testar-trava-na-copia.sh <arquivo.dump>"
  exit 1
fi

existe=$(docker exec "$DB_CONTAINER" sh -c 'psql -X -At -U "$POSTGRES_USER" -d postgres -c "select 1 from pg_database where datname = '\''vidracaria_copia_trava'\''"')
if [ "$existe" = "1" ]; then
  echo "O banco $COPIA já existe. Confira e apague antes: docker exec $DB_CONTAINER sh -c 'dropdb -U \"\$POSTGRES_USER\" $COPIA'"
  exit 1
fi

echo "== Criando a cópia $COPIA"
docker exec "$DB_CONTAINER" sh -c 'createdb -U "$POSTGRES_USER" vidracaria_copia_trava'
apagar_copia() {
  echo "== Apagando a cópia $COPIA"
  if ! docker exec "$DB_CONTAINER" sh -c 'dropdb -U "$POSTGRES_USER" --if-exists --force vidracaria_copia_trava'; then
    echo "ATENÇÃO: não consegui apagar a cópia $COPIA. Apague à mão: docker exec $DB_CONTAINER sh -c 'dropdb -U \"\$POSTGRES_USER\" --force $COPIA'"
  fi
}
trap apagar_copia EXIT

echo "== Restaurando o backup na cópia"
docker exec -i "$DB_CONTAINER" sh -c 'pg_restore -U "$POSTGRES_USER" -d vidracaria_copia_trava --exit-on-error' < "$DUMP"

echo "== Rodando as migrations na cópia"
docker compose --profile tools run --rm migrate sh -c 'DATABASE_URL="${DATABASE_URL%/*}/vidracaria_copia_trava" npm run migrate'

echo "== Conferindo a trava na cópia"
SAIDA=$(docker exec -i "$DB_CONTAINER" sh -c 'psql -X -v ON_ERROR_STOP=1 -q -A -F "|" -P footer=off -U "$POSTGRES_USER" -d vidracaria_copia_trava' < scripts/sql/conferir-trava.sql)
echo "$SAIDA" | grep -E '^[a-z_]+\|' || true

if echo "$SAIDA" | grep -qE '\|f$'; then
  echo "A TRAVA FALHOU na cópia: veja as linhas que terminam em |f. Não rode a migração de verdade."
  exit 1
fi
if ! echo "$SAIDA" | grep -qE '\|t$'; then
  echo "A conferência não devolveu nenhuma tabela. Não rode a migração de verdade."
  exit 1
fi

echo "trava conferida na cópia"
