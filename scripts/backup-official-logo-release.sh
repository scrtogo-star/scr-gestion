#!/bin/sh
set -eu
umask 077
cd /opt/scr-app
backup="/opt/scr-app/backups/official-logo-$(date -u +%Y%m%d-%H%M%S)"
mkdir -p "$backup"
volume=$(docker inspect scr-app --format '{{range .Mounts}}{{if eq .Destination "/app/data"}}{{.Source}}{{end}}{{end}}')
test -d "$volume"
docker exec scr-app sqlite3 -readonly /app/data/scr.sqlite ".backup '/tmp/official-logo-before.sqlite'"
docker exec scr-app sqlite3 -readonly /tmp/official-logo-before.sqlite 'PRAGMA integrity_check;' > "$backup/sqlite-integrity.txt"
test "$(cat "$backup/sqlite-integrity.txt")" = ok
docker cp scr-app:/tmp/official-logo-before.sqlite "$backup/scr.sqlite"
tar -czf "$backup/app-data-files.tar.gz" --exclude='./scr.sqlite' --exclude='./scr.sqlite-wal' --exclude='./scr.sqlite-shm' -C "$volume" .
tar -czf "$backup/application.tar.gz" server.js public scripts src package.json pnpm-lock.yaml Dockerfile docker-compose.prod.yml .env deploy/nginx deploy/certbot/conf deploy/www
docker exec scr-postgres sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "$backup/postgres.dump"
docker exec -i scr-postgres pg_restore --list < "$backup/postgres.dump" > "$backup/postgres-restore-list.txt"
tar -tzf "$backup/application.tar.gz" > "$backup/application-files-list.txt"
tar -tzf "$backup/app-data-files.tar.gz" > "$backup/app-data-files-list.txt"
sha256sum "$backup/scr.sqlite" "$backup/app-data-files.tar.gz" "$backup/application.tar.gz" "$backup/postgres.dump" > "$backup/SHA256SUMS"
sha256sum -c "$backup/SHA256SUMS"
printf 'BACKUP=%s\n' "$backup"
du -sh "$backup"
