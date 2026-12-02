#!/usr/bin/env sh
set -eu

BACKUP_DIR="${BACKUP_DIR:-/backups/sqlite}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
STAMP="$(date +%Y%m%d-%H%M%S)"

mkdir -p "$BACKUP_DIR"

CONTAINER_ID="$(docker compose -f docker-compose.prod.yml ps -q app)"
if [ -z "$CONTAINER_ID" ]; then
  echo "App container not running."
  exit 1
fi

docker cp "$CONTAINER_ID:/app/data/scr.sqlite" "$BACKUP_DIR/scr-sqlite-$STAMP.sqlite"
gzip "$BACKUP_DIR/scr-sqlite-$STAMP.sqlite"

find "$BACKUP_DIR" -type f -name "scr-sqlite-*.sqlite.gz" -mtime +"$RETENTION_DAYS" -delete

echo "SQLite backup created: $BACKUP_DIR/scr-sqlite-$STAMP.sqlite.gz"
