#!/bin/sh
set -eu
cd /opt/scr-app
release=/opt/scr-app/releases/20261021-qr-labels
test "$(docker inspect scr-app --format '{{.Image}}')" = sha256:224c9feb8771d63f1d06360d5a03472ab16aeeb487e14cb8ee60dcba4eeca629
test "$(sha256sum server.js | cut -d ' ' -f 1)" = a5e1a5ade5e019629e61eb6c277a202c6c0825516811048dfc726961cbab9450
docker tag "$(docker inspect scr-app --format '{{.Image}}')" scr-app-rollback:qr-labels-20261021
files='server.js scripts/generate_qr_labels_ol125.py public/scr-code/app.js public/scr-code/styles.css public/scr-code/index.html'
tar -cf "$release/previous-source.tar" $files
docker build -f "$release/deploy/qr-labels-20261021.Dockerfile" -t scr-app-app "$release"
for file in $files; do cp "$release/$file" "/opt/scr-app/$file"; done
docker compose -f docker-compose.prod.yml up -d --no-deps --no-build app
docker inspect scr-app --format '{{.Image}} {{.State.Status}}'
