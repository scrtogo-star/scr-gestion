#!/bin/sh
set -eu
cd /opt/scr-app
release=/opt/scr-app/releases/20261016-zone-picker
test "$(docker inspect scr-app --format '{{.Image}}')" = sha256:92d3e83c2e39f362b8f774e02b0809d721773e6280fdfb4a280a223584b37437
docker tag scr-app-app scr-app-rollback:zone-picker-20261016
tar -cf "$release/previous-source.tar" public/app.js public/styles.css public/index.html
docker build -f "$release/deploy/zone-picker-20261016.Dockerfile" -t scr-app-app "$release"
for file in public/app.js public/styles.css public/index.html; do
  cp "$release/$file" "/opt/scr-app/$file"
done
docker compose -f docker-compose.prod.yml up -d --no-deps --no-build app
docker inspect scr-app --format '{{.Image}} {{.State.Status}}'
