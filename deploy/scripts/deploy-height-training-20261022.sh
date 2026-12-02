#!/bin/sh
set -eu
cd /opt/scr-app
release=/opt/scr-app/releases/20261022-height-training
test "$(docker inspect scr-app --format '{{.Image}}')" = sha256:e935f9554a0af2e00956934b2aabe0833bf6724f0f320f30dfe73a8fa30841a9
docker tag "$(docker inspect scr-app --format '{{.Image}}')" scr-app-rollback:height-training-20261022
tar -cf "$release/previous-source.tar" public/app.js public/index.html
docker build -f "$release/deploy/height-training-20261022.Dockerfile" -t scr-app-app "$release"
mkdir -p public/assets/training/hauteur
for file in public/app.js public/index.html public/training-height.js public/training-height-data.js public/training-height.css public/assets/training/hauteur/terminal.webp; do
  cp "$release/$file" "$file"
done
docker compose -f docker-compose.prod.yml up -d --no-deps --no-build app
docker inspect scr-app --format '{{.Image}} {{.State.Status}}'
