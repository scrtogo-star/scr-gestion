#!/bin/sh
set -eu
cd /opt/scr-app
release=/opt/scr-app/releases/20261016-new-equipment-zones
test "$(docker inspect scr-app --format '{{.Image}}')" = sha256:4c4ed0b867aac48495b382b1775ec88f7a703c1677cf967bad6ed6840c6712d0
docker tag scr-app-app scr-app-rollback:new-equipment-zones-20261016
tar -cf "$release/previous-source.tar" public/scr-code/app.js public/scr-code/styles.css public/scr-code/index.html
docker build -f "$release/deploy/new-equipment-zones-20261016.Dockerfile" -t scr-app-app "$release"
for file in public/scr-code/app.js public/scr-code/styles.css public/scr-code/index.html; do
  cp "$release/$file" "/opt/scr-app/$file"
done
docker compose -f docker-compose.prod.yml up -d --no-deps --no-build app
docker inspect scr-app --format '{{.Image}} {{.State.Status}}'
