#!/bin/sh
set -eu
cd /opt/scr-app
release=/opt/scr-app/releases/20261016-site-rename
test "$(docker inspect scr-app --format '{{.Image}}')" = sha256:a64d20a28057fa4d1303dbcfc7a384bd3eb92ba733ab27ea78dce6480022e40b
docker tag scr-app-app scr-app-rollback:site-rename-20261016
tar -cf "$release/previous-source.tar" server.js public/app.js public/index.html
docker build -f "$release/deploy/site-rename-20261016.Dockerfile" -t scr-app-app "$release"
for file in server.js public/app.js public/index.html; do
  cp "$release/$file" "/opt/scr-app/$file"
done
docker compose -f docker-compose.prod.yml up -d --no-deps --no-build app
docker inspect scr-app --format '{{.Image}} {{.State.Status}}'
