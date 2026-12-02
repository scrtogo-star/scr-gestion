#!/bin/sh
set -eu
cd /opt/scr-app
release=/opt/scr-app/releases/20261016-stock-description
test "$(docker inspect scr-app --format '{{.Image}}')" = sha256:0390984dbd9d3bf6ff36041a1e7871b1335abdb847124b8ebdabbdcfbf936464
docker tag scr-app-app scr-app-rollback:stock-description-20261016
tar -cf "$release/previous-source.tar" server.js public/app.js public/index.html
docker build -f "$release/deploy/stock-description-20261016.Dockerfile" -t scr-app-app "$release"
for file in server.js public/app.js public/index.html; do
  cp "$release/$file" "/opt/scr-app/$file"
done
docker compose -f docker-compose.prod.yml up -d --no-deps --no-build app
docker inspect scr-app --format '{{.Image}} {{.State.Status}}'
