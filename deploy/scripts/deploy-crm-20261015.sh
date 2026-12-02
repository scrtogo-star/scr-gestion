#!/bin/sh
set -eu
cd /opt/scr-app
release=/opt/scr-app/releases/20261015-crm
test "$(docker inspect scr-app --format '{{.Image}}')" = sha256:b658427b8189eac3dd0d908a2ffd0073a011ba18add835963b978a3d7de3ca06
docker tag scr-app-app scr-app-rollback:crm-20261015
tar -cf "$release/previous-source.tar" server.js public/app.js public/index.html public/portail-client/app.js public/portail-client/index.html
docker build -f "$release/deploy/crm-20261015.Dockerfile" -t scr-app-app "$release"
for file in server.js public/app.js public/index.html public/crm.js public/crm.css public/portail-client/app.js public/portail-client/index.html scripts/client-request-mail.cjs; do
  cp "$release/$file" "/opt/scr-app/$file"
done
docker compose -f docker-compose.prod.yml up -d --no-deps --no-build app
docker inspect scr-app --format '{{.Image}} {{.State.Status}}'
