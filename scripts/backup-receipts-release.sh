#!/usr/bin/env bash
set -euo pipefail
cd /opt/scr-app
backup="/opt/scr-app/backups/receipts-$(date -u +%Y%m%d-%H%M%S)"
mkdir -m 700 "$backup"
docker exec scr-app sqlite3 /app/data/scr.sqlite ".backup '/app/data/.receipts-predeploy.sqlite'"
test "$(docker exec scr-app sqlite3 /app/data/.receipts-predeploy.sqlite 'PRAGMA integrity_check;')" = ok
volume=$(docker volume inspect scr-app_scr_app_data --format '{{.Mountpoint}}')
mv "$volume/.receipts-predeploy.sqlite" "$backup/scr.sqlite"
tar -czf "$backup/data-files.tgz" --exclude=scr.sqlite --exclude=scr.sqlite-wal --exclude=scr.sqlite-shm -C "$volume" .
tar -tzf "$backup/data-files.tgz" >/dev/null
tar -czf "$backup/code-config.tgz" server.js public/app.js public/styles.css public/index.html Dockerfile docker-compose.prod.yml .env deploy/nginx/conf.d
docker exec scr-postgres sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' | gzip > "$backup/postgres.sql.gz"
gzip -t "$backup/postgres.sql.gz"
docker inspect scr-app --format '{{.Image}}' > "$backup/image-id.txt"
docker image tag "$(cat "$backup/image-id.txt")" scr-app-rollback:receipts-20260928
docker exec scr-app sqlite3 -json /app/data/scr.sqlite "SELECT (SELECT COUNT(*) FROM clients) clients,(SELECT COUNT(*) FROM equipment_assets) assets,(SELECT COUNT(*) FROM reports) reports,(SELECT COUNT(*) FROM suppliers) suppliers,(SELECT COUNT(*) FROM spare_parts) parts,(SELECT COALESCE(SUM(stockQty),0) FROM spare_parts) stock;" > "$backup/counts-before.json"
(cd "$backup" && sha256sum scr.sqlite data-files.tgz code-config.tgz postgres.sql.gz > SHA256SUMS && sha256sum -c SHA256SUMS)
printf '%s\n' "$backup"
cat "$backup/counts-before.json"
df -h /
