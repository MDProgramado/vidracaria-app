#!/usr/bin/env bash
# Apaga os dados de teste do banco e começa limpo.
#
# Fica: tabela de preços (vidros, acessórios, mão de obra), modelos de
# produto, exemplos de orçamento, parâmetros do sistema e as empresas.
# Sai: clientes, orçamentos, OS, agenda, pagamentos, usuários, equipe,
# auditoria, notificações, arquivos enviados e todo o resto.
#
# Antes de apagar, o script mostra quantos registros tem cada tabela, faz um
# backup completo e pede para você digitar APAGAR. No fim, cria um usuário
# ADMIN com o e-mail e a senha que você digitar (a senha não aparece na tela).
#
# Uso, na pasta do projeto, como root:
#   bash scripts/limpar-dados-teste.sh
#   docker compose restart backend
set -euo pipefail
cd "$(dirname "$0")/.."

DB_CONTAINER=${DB_CONTAINER:-vidracaria-db}
BACKEND_CONTAINER=${BACKEND_CONTAINER:-vidracaria-backend}
REDIS_CONTAINER=${REDIS_CONTAINER:-vidracaria-redis}
BACKUP_DIR=${BACKUP_DIR:-backups-manuais}
SQL_FILE=scripts/sql/limpar-dados-teste.sql

falhar() { echo "$1" >&2; exit 1; }

# psql dentro do container do banco, com o superusuário dele.
psql_db() { docker exec -i "$DB_CONTAINER" sh -c 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB" "$@"' psql "$@"; }

CONTAGENS_SQL="select table_name, (xpath('/row/c/text()', query_to_xml(format('select count(*) as c from %I', table_name), false, true, '')))[1]::text::int from information_schema.tables where table_schema = 'public' and table_type = 'BASE TABLE' order by 1"
mostrar_contagens() { psql_db -At -F ' | ' -c "$CONTAGENS_SQL" < /dev/null; }

[ -f "$SQL_FILE" ] || falhar "Arquivo $SQL_FILE não encontrado. Rode na pasta do projeto, depois de git pull."

# 1. Containers rodando
for c in "$DB_CONTAINER" "$BACKEND_CONTAINER" "$REDIS_CONTAINER"; do
  [ "$(docker inspect -f '{{.State.Running}}' "$c" 2>/dev/null || true)" = "true" ] \
    || falhar "O container $c não está rodando. Nada foi apagado."
done

# 2. Novo administrador
echo "Depois da limpeza, este será o único usuário do sistema (papel ADMIN)."
read -r -p "E-mail do novo administrador: " EMAIL
[[ "$EMAIL" =~ ^[^@[:space:]]+@[^@[:space:]]+\.[^@[:space:]]+$ ]] || falhar "E-mail inválido. Nada foi apagado."
read -rs -p "Senha (mínimo 8 caracteres): " SENHA; echo
read -rs -p "Repita a senha: " SENHA2; echo
[ "$SENHA" = "$SENHA2" ] || falhar "As senhas não são iguais. Nada foi apagado."
[ "${#SENHA}" -ge 8 ] || falhar "A senha precisa ter pelo menos 8 caracteres. Nada foi apagado."

# O hash é feito dentro do container do backend (mesmo bcrypt do sistema).
# A senha vai pela entrada padrão, nunca como argumento de comando.
HASH=$(printf '%s' "$SENHA" | docker exec -i "$BACKEND_CONTAINER" node -e "let s='';process.stdin.on('data',d=>s+=d).on('end',()=>require('bcrypt').hash(s,12).then(h=>process.stdout.write(h)))")
unset SENHA SENHA2
[[ "$HASH" == \$2* ]] || falhar "Não consegui gerar o hash da senha. Nada foi apagado."

# 3. O que tem hoje
echo
echo "Registros por tabela, agora:"
mostrar_contagens

# 4. Confirmação
echo
echo "Fica: glass_prices, accessories, labor_prices, product_templates, template_items,"
echo "      budget_examples, system_parameters, companies (e company_settings volta ao padrão)."
echo "Sai:  todo o resto, inclusive usuários e arquivos enviados."
read -r -p "Digite APAGAR para continuar: " RESPOSTA
[ "$RESPOSTA" = "APAGAR" ] || falhar "Nada foi apagado."

# 5. Backup completo antes de apagar
mkdir -p "$BACKUP_DIR"
BACKUP="$BACKUP_DIR/antes-limpeza-$(date +%Y%m%d_%H%M%S).dump"
if ! docker exec "$DB_CONTAINER" sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$BACKUP"; then
  rm -f "$BACKUP"
  falhar "Backup falhou. Nada foi apagado."
fi
chmod 600 "$BACKUP"
# pg_restore -f /dev/null lê o arquivo inteiro; -l leria só o índice e deixaria passar um dump cortado.
if [ ! -s "$BACKUP" ] || ! docker exec -i "$DB_CONTAINER" pg_restore -f /dev/null < "$BACKUP" > /dev/null; then
  falhar "Backup vazio ou com defeito ($BACKUP). Nada foi apagado."
fi
echo "Backup feito: $BACKUP"

# 6 e 7. Limpeza e novo administrador numa transação só: ou tudo, ou nada.
{
  echo "SET client_min_messages TO warning;"
  cat "$SQL_FILE"
  # Sem DEFAULT de empresa desde a etapa 2d3: o administrador fica na empresa modelo.
  echo "INSERT INTO users (company_id, name, email, password_hash, role) VALUES ('00000000-0000-4000-8000-000000000001', 'Administrador', :'email', :'hash', 'ADMIN');"
} | psql_db -v ON_ERROR_STOP=1 -1 -q -v email="$EMAIL" -v hash="$HASH"

# 8. Arquivos de teste (fotos, PDFs, anexos, certificado)
docker exec "$BACKEND_CONTAINER" sh -c 'find /app/uploads -mindepth 1 -delete'

# 9. Cache e filas do Redis
docker exec "$REDIS_CONTAINER" redis-cli FLUSHALL > /dev/null

# 10. Como ficou
echo
echo "Registros por tabela, depois:"
mostrar_contagens
echo
echo "Pronto. Entre com $EMAIL. Backup em $BACKUP."
echo "Agora rode: docker compose restart backend"
