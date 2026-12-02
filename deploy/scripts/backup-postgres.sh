#!/usr/bin/env sh
set -eu

BACKUP_DIR="${BACKUP_DIR:-/backups/postgres}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
STAMP="$(date +%Y%m%d-%H%M%S)"

mkdir -p "$BACKUP_DIR"

docker compose -f docker-compose.prod.yml exec -T postgres \
  pg_dump -U "${POSTGRES_USER:-scr_user}" -d "${POSTGRES_DB:-scr_gestion}" \
  | gzip > "$BACKUP_DIR/scr-postgres-$STAMP.sql.gz"

find "$BACKUP_DIR" -type f -name "scr-postgres-*.sql.gz" -mtime +"$RETENTION_DAYS" -delete

echo "PostgreSQL backup created: $BACKUP_DIR/scr-postgres-$STAMP.sql.gz"
