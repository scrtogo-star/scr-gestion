#!/bin/sh
# Publication automatique SCR Gestion.
# Lancé toutes les 2 minutes (cron de l'utilisateur scr). Ne fait rien tant que
# la branche GitHub "production" n'a pas bougé. Quand Josias valide une
# modification (fusion vers "production"), ce script :
#   1. contrôle la syntaxe du nouveau code,
#   2. sauvegarde la base (copie cohérente + contrôle d'intégrité),
#   3. garde l'image actuelle comme point de retour arrière,
#   4. construit et démarre la nouvelle version,
#   5. vérifie que l'application répond, sinon revient en arrière tout seul.
# Journal : /opt/scr-app/autodeploy/deploy.log
# Version en ligne : https://app.scrtogo.com/version.json
set -eu

APP=${SCR_APP_DIR:-/opt/scr-app}
REPO=$APP/repo
STATE=$APP/autodeploy
BRANCH=production
LOG=$STATE/deploy.log
COMPOSE="docker compose -f $APP/docker-compose.prod.yml"

mkdir -p "$STATE"
exec 9>"$STATE/lock"
flock -n 9 || exit 0

log() { echo "$(date '+%Y-%m-%d %H:%M:%S') $*" >> "$LOG"; }

cd "$REPO"
git fetch -q origin "$BRANCH" 2>>"$LOG" || { log "ERREUR fetch GitHub"; exit 1; }
NEW=$(git rev-parse "origin/$BRANCH")
CUR=$(cat "$STATE/deployed" 2>/dev/null || echo aucun)
[ "$NEW" = "$CUR" ] && exit 0
# Une version déjà refusée n'est pas retentée en boucle : il faut une nouvelle validation.
[ "$NEW" = "$(cat "$STATE/failed" 2>/dev/null || true)" ] && exit 0

fail() { log "ECHEC : $* (version $NEW non publiee, production inchangee)"; echo "$NEW" > "$STATE/failed"; exit 1; }

log "=== Publication $CUR -> $NEW : $(git log -1 --format=%s "$NEW")"
git checkout -q --force --detach "$NEW" || fail "checkout"

# Espace disque : la sauvegarde de la base (~1,2 Go) et la nouvelle image en ont besoin.
FREE_KB=$(df -Pk / | awk 'NR==2 {print $4}')
[ "$FREE_KB" -ge 3000000 ] || fail "moins de 3 Go libres sur le disque ($((FREE_KB / 1024)) Mo)"

TAG=auto-$(date +%Y%m%d-%H%M%S)
CURIMG=$(docker inspect scr-app --format '{{.Image}}') || fail "conteneur scr-app introuvable"

# 1. Syntaxe, avec le Node de l'image actuelle
docker run --rm --entrypoint node -v "$REPO:/src:ro" "$CURIMG" --check /src/server.js >>"$LOG" 2>&1 || fail "erreur de syntaxe server.js"
docker run --rm --entrypoint node -v "$REPO:/src:ro" "$CURIMG" --check /src/public/app.js >>"$LOG" 2>&1 || fail "erreur de syntaxe app.js"

# 2. Sauvegarde de la base
docker exec scr-app sqlite3 /app/data/scr.sqlite ".backup /app/data/pre-$TAG.sqlite" >>"$LOG" 2>&1 || fail "sauvegarde base"
[ "$(docker exec scr-app sqlite3 "/app/data/pre-$TAG.sqlite" 'PRAGMA integrity_check;')" = ok ] || fail "sauvegarde non integre"
log "Sauvegarde OK : /app/data/pre-$TAG.sqlite"

# 3. Point de retour arrière
docker tag "$CURIMG" "scr-app-rollback:$TAG"

# 4. Nouvelle image : on part de l'image en ligne et on remplace uniquement le code
#    versionné (server.js, public/, scripts/). Les données (/app/data) ne sont jamais touchées.
cat > "$STATE/Dockerfile.auto" <<EOF
FROM scr-app-rollback:$TAG
USER root
COPY server.js /app/server.js
COPY public /app/public
COPY scripts /app/scripts
RUN printf '{"commit":"%s","publie":"%s"}\n' "$NEW" "$(date -Is)" > /app/public/version.json \
 && chown -R node:node /app/server.js /app/public /app/scripts
USER node
RUN node --check /app/server.js && node --check /app/public/app.js
EOF
docker build -q -f "$STATE/Dockerfile.auto" -t scr-app-app "$REPO" >>"$LOG" 2>&1 || fail "construction de l'image"
$COMPOSE up -d --no-deps --no-build app >>"$LOG" 2>&1 || true

# 5. Vérification : l'application doit répondre dans les 60 secondes
ok=0
for i in 1 2 3 4 5 6 7 8 9 10 11 12; do
  sleep 5
  if docker exec scr-app node -e "fetch('http://127.0.0.1:4173/').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))" 2>/dev/null; then ok=1; break; fi
done
if [ "$ok" != 1 ]; then
  log "L'application ne repond pas : retour arriere automatique vers $TAG"
  docker tag "scr-app-rollback:$TAG" scr-app-app
  $COMPOSE up -d --no-deps --no-build app >>"$LOG" 2>&1 || true
  fail "application ne repondait pas (retour arriere effectue)"
fi

# Copie hôte (pour les reconstructions futures), sans rien supprimer
cp server.js "$APP/server.js" && cp -R public/. "$APP/public/" && cp -R scripts/. "$APP/scripts/"
echo "$NEW" > "$STATE/deployed"
rm -f "$STATE/failed"

# Ménage : garder les 2 dernières copies de base avant publication et les
# 3 derniers points de retour arrière automatiques ; vider le cache de construction.
docker exec scr-app sh -c 'ls -1t /app/data/pre-auto-*.sqlite 2>/dev/null | tail -n +3 | xargs -r rm -f' >>"$LOG" 2>&1 || true
docker images scr-app-rollback --format '{{.Tag}}' | grep '^auto-' | sort -r | tail -n +4 | while read -r old; do
  docker rmi "scr-app-rollback:$old" >>"$LOG" 2>&1 || true
done
docker image prune -f >>"$LOG" 2>&1 || true
docker builder prune -f >>"$LOG" 2>&1 || true
log "Menage : $(df -Ph / | awk 'NR==2 {print $4}') libres"
log "OK : version $NEW en ligne (retour arriere possible : scr-app-rollback:$TAG)"
