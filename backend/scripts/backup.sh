#!/usr/bin/env bash
# ==============================================================================
# Script de Backup Automático Robusto — Sistema de Vidraçaria
# ==============================================================================

set -e

# Configuração de diretórios (permite customizar BACKUP_DIR via .env/ambiente)
BACKUP_DIR="${BACKUP_DIR:-./backups}"
DB_BACKUP_DIR="${BACKUP_DIR}/db"
STORAGE_BACKUP_DIR="${BACKUP_DIR}/storage"
LOG_FILE="${BACKUP_DIR}/backup.log"

TIMESTAMP=$(date +"%Y-%m-%d-%H%M%S")
BACKUP_FILENAME="backup-${TIMESTAMP}.sql.gz"
BACKUP_FILEPATH="${DB_BACKUP_DIR}/${BACKUP_FILENAME}"

mkdir -p "$DB_BACKUP_DIR" "$STORAGE_BACKUP_DIR"

log() {
  echo "[$(date +'%Y-%m-%d %H:%M:%S')] $1" | tee -a "$LOG_FILE"
}

log "=================================================="
log "Iniciando processo de backup automático..."
log "Diretório de destino: ${BACKUP_DIR}"

# 1. Executa pg_dump do banco PostgreSQL configurado em DATABASE_URL
if [ -n "$DATABASE_URL" ]; then
  log "Executando pg_dump do PostgreSQL..."
  if pg_dump "$DATABASE_URL" | gzip > "$BACKUP_FILEPATH"; then
    FILE_SIZE=$(du -h "$BACKUP_FILEPATH" | cut -f1)
    log "SUCCESS: Backup do banco salvo com sucesso em ${BACKUP_FILEPATH} (${FILE_SIZE})"
  else
    log "ERROR: Falha ao executar pg_dump"
    exit 1
  fi
else
  log "ERROR: DATABASE_URL não foi configurada no ambiente."
  exit 1
fi

# 2. Copia arquivos do bucket S3/MinIO (fotos, PDFs) ou uploads locais para backups/storage/
log "Copiando arquivos de mídia/storage..."
if command -v aws >/dev/null 2>&1; then
  S3_SRC="${S3_ENDPOINT:-http://localhost:9000}/${S3_BUCKET_PHOTOS:-vidracaria-photos}"
  log "Usando aws-cli para sincronizar fotos/documentos de ${S3_SRC}..."
  aws s3 sync "${S3_SRC}" "${STORAGE_BACKUP_DIR}/photos" --no-verify-ssl || log "WARNING: Falha ao sincronizar fotos via aws-cli"
elif command -v rclone >/dev/null 2>&1; then
  log "Usando rclone para sincronizar storage..."
  rclone sync minio:vidracaria-photos "${STORAGE_BACKUP_DIR}/photos" || log "WARNING: Falha ao sincronizar storage via rclone"
else
  log "INFO: aws-cli/rclone não detectado. Verificando pasta de uploads locais..."
  if [ -d "./uploads" ]; then
    cp -r ./uploads "${STORAGE_BACKUP_DIR}/uploads_${TIMESTAMP}"
    log "SUCCESS: Copiados uploads locais para ${STORAGE_BACKUP_DIR}"
  else
    log "INFO: Nenhuma pasta de uploads local encontrada para copiar."
  fi
fi

# 3. Remover backups com mais de 30 dias
log "Removendo backups com mais de 30 dias de ${DB_BACKUP_DIR}..."
REMOVED_COUNT=$(find "$DB_BACKUP_DIR" -name "backup-*.sql.gz" -type f -mtime +30 -print -delete | wc -l)
log "Limpeza concluída. ${REMOVED_COUNT} backup(s) antigo(s) removido(s)."

# 4. Opcional: Envio para S3 remoto ou Google Drive (configurável via .env)
if [ "${REMOTE_BACKUP_ENABLED:-false}" = "true" ] && [ -n "${REMOTE_BACKUP_BUCKET}" ]; then
  log "Envio remoto ativado. Enviando para s3://${REMOTE_BACKUP_BUCKET}/db/${BACKUP_FILENAME}..."
  if command -v aws >/dev/null 2>&1; then
    aws s3 cp "$BACKUP_FILEPATH" "s3://${REMOTE_BACKUP_BUCKET}/db/${BACKUP_FILENAME}" && \
      log "SUCCESS: Envio remoto para S3 concluído."
  elif command -v rclone >/dev/null 2>&1; then
    rclone copy "$BACKUP_FILEPATH" "${REMOTE_BACKUP_TARGET:-gdrive:backups}" && \
      log "SUCCESS: Envio remoto via rclone concluído."
  else
    log "WARNING: Envio remoto ativado, mas nem aws-cli nem rclone foram encontrados."
  fi
fi

log "Processo de backup concluído com sucesso."
log "=================================================="
