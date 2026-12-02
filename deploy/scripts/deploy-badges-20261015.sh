#!/bin/sh
set -eu
cd /opt/scr-app
release=/opt/scr-app/releases/20261015-badges
test "$(docker inspect scr-app --format '{{.Image}}')" = sha256:5c385ee9556817f05aa80f9976f15e1ca3b2a468e7e02e90dbf21a8844dfbb06
docker tag scr-app-app scr-app-rollback:badges-20261015
tar -cf "$release/previous-source.tar" server.js scripts/generate_personnel_badge_pdf.py
docker build -f "$release/deploy/badges-20261015.Dockerfile" -t scr-app-app "$release"
mkdir -p public/assets/icons/reports
for file in server.js scripts/generate_personnel_badge_pdf.py public/assets/icons/reports/phone.svg; do
  cp "$release/$file" "/opt/scr-app/$file"
done
docker compose -f docker-compose.prod.yml up -d --no-deps --no-build app
docker inspect scr-app --format '{{.Image}} {{.State.Status}}'
