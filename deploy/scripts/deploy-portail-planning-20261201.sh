#!/bin/sh
# 1) Sociétés autorisées multiples (portail client)  2) Planning : client du devis respecté
set -eu
cd /opt/scr-app
release=/opt/scr-app/releases/20261201-portail-planning
TAG=portail-planning-20261201

echo "71df015a2ec7cde8673980273ee33eb814650eb0bca8db1a8e047bc218699cec  server.js" > /tmp/scr-expected.sha256
echo "9da61046438d81414555687a55d2c65dfa2207ac65913e926f7f42f8e869fb77  public/app.js" >> /tmp/scr-expected.sha256
sha256sum -c /tmp/scr-expected.sha256 || { echo "ARRET : la production differe de la base locale. Rien n'a ete modifie." >&2; exit 1; }

# Sauvegarde coherente de la base (dans le volume de donnees) avant publication
docker exec scr-app sqlite3 /app/data/scr.sqlite ".backup /app/data/pre-$TAG.sqlite" || { echo "ARRET : sauvegarde de la base echouee, rien n'a ete publie" >&2; exit 1; }
docker exec scr-app sqlite3 /app/data/pre-$TAG.sqlite "PRAGMA integrity_check;" | grep -qx ok || { echo "ARRET : sauvegarde non integre, rien n'a ete publie" >&2; exit 1; }
echo "Sauvegarde base OK : /app/data/pre-$TAG.sqlite"

docker tag "$(docker inspect scr-app --format '{{.Image}}')" scr-app-rollback:$TAG
tar -cf "$release/previous-source.tar" server.js public/app.js public/index.html
docker build -f "$release/deploy/$TAG.Dockerfile" -t scr-app-app "$release"
for file in server.js public/app.js public/index.html; do cp "$release/$file" "$file"; done
docker compose -f docker-compose.prod.yml up -d --no-deps --no-build app
sleep 6
docker inspect scr-app --format '{{.Image}} {{.State.Status}}'
docker logs --tail 15 scr-app
echo "Retour arriere : docker tag scr-app-rollback:$TAG scr-app-app && tar -xf $release/previous-source.tar && docker compose -f docker-compose.prod.yml up -d --no-deps --no-build app"
