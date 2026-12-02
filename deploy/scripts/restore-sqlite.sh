#!/usr/bin/env sh
set -eu

if [ "${1:-}" = "" ]; then
  echo "Usage: ./deploy/scripts/restore-sqlite.sh /backups/sqlite/scr-sqlite-YYYYMMDD-HHMMSS.sqlite.gz"
  exit 1
fi

docker compose -f docker-compose.prod.yml stop app || true
if ! docker ps -a --format '{{.Names}}' | grep -qx 'scr-app'; then
  docker compose -f docker-compose.prod.yml create app
fi

gunzip -c "$1" > /tmp/scr.sqlite
docker cp /tmp/scr.sqlite scr-app:/app/data/scr.sqlite
rm -f /tmp/scr.sqlite
docker compose -f docker-compose.prod.yml up -d app

echo "SQLite restore completed from: $1"
