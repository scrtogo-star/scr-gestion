#!/usr/bin/env sh
set -eu

if [ "${1:-}" = "" ]; then
  echo "Usage: ./deploy/scripts/restore-postgres.sh /backups/postgres/scr-postgres-YYYYMMDD-HHMMSS.sql.gz"
  exit 1
fi

gunzip -c "$1" | docker compose -f docker-compose.prod.yml exec -T postgres \
  psql -U "${POSTGRES_USER:-scr_user}" -d "${POSTGRES_DB:-scr_gestion}"

echo "PostgreSQL restore completed from: $1"
