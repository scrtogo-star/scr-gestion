#!/bin/sh
# Installation unique de la publication automatique, à lancer SUR LE SERVEUR
# en administrateur (sudo), comme les sauvegardes : l'utilisateur scr n'a pas
# accès à Docker.
#   sudo sh install-autodeploy.sh cle       -> crée (ou reprend) la clé de lecture GitHub et l'affiche
#   sudo sh install-autodeploy.sh installer -> clone le dépôt et active la vérification toutes les 2 min
# Aucune publication n'a lieu pendant l'installation : la version actuelle de la
# branche "production" est seulement marquée comme déjà en place.
set -eu
APP=/opt/scr-app
REPO=$APP/repo
STATE=$APP/autodeploy
KEY=/root/.ssh/scr_gestion_deploy
OLDKEY=/home/scr/.ssh/scr_gestion_deploy
REMOTE=git@github-scr-gestion:scrtogo-star/scr-gestion.git
CRON=/etc/cron.d/scr-autodeploy

[ "$(id -u)" = 0 ] || { echo "ARRET : lancer avec sudo."; exit 1; }
for cmd in git docker flock ssh-keygen; do
  command -v "$cmd" >/dev/null || { echo "ARRET : '$cmd' manque sur le serveur."; exit 1; }
done
docker inspect scr-app >/dev/null || { echo "ARRET : conteneur scr-app introuvable."; exit 1; }

case "${1:-}" in
cle)
  mkdir -p /root/.ssh && chmod 700 /root/.ssh
  if [ ! -f "$KEY" ]; then
    if [ -f "$OLDKEY" ]; then
      # Reprend la clé déjà créée (et déjà ajoutée sur GitHub) le 2 décembre.
      cp "$OLDKEY" "$KEY" && cp "$OLDKEY.pub" "$KEY.pub"
    else
      ssh-keygen -q -t ed25519 -N "" -C "scr-app-autodeploy (lecture seule)" -f "$KEY"
    fi
    chmod 600 "$KEY"
  fi
  if ! grep -q "Host github-scr-gestion" /root/.ssh/config 2>/dev/null; then
    printf 'Host github-scr-gestion\n  HostName github.com\n  User git\n  IdentityFile %s\n  IdentitiesOnly yes\n' "$KEY" >> /root/.ssh/config
    chmod 600 /root/.ssh/config
  fi
  ssh-keygen -F github.com -f /root/.ssh/known_hosts >/dev/null 2>&1 || ssh-keyscan -t ed25519 github.com >> /root/.ssh/known_hosts 2>/dev/null
  cat "$KEY.pub"
  ;;
installer)
  # Test d'accès en lecture au dépôt avant toute installation
  git ls-remote "$REMOTE" production >/dev/null 2>&1 || { echo "ARRET : le serveur ne peut pas lire le dépôt GitHub (clé de déploiement absente de GitHub ?)."; exit 1; }
  if [ -d "$REPO/.git" ]; then
    git -C "$REPO" fetch -q origin production
  else
    git clone -q --branch production "$REMOTE" "$REPO"
  fi
  mkdir -p "$STATE"
  cp "$REPO/deploy/auto/scr-autodeploy.sh" "$STATE/scr-autodeploy.sh"
  chmod 700 "$STATE/scr-autodeploy.sh"
  if [ ! -f "$STATE/deployed" ]; then
    # Point de départ : le commit indiqué (version déjà en ligne). Tout ce qui a
    # été validé depuis sera publié au premier passage, avec tous les contrôles.
    if [ -n "${2:-}" ]; then
      git -C "$REPO" rev-parse --verify "${2}^{commit}" > "$STATE/deployed"
    else
      git -C "$REPO" rev-parse origin/production > "$STATE/deployed"
    fi
  fi
  printf 'SHELL=/bin/sh\nPATH=/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin\n*/2 * * * * root %s/scr-autodeploy.sh\n' "$STATE" > "$CRON"
  chmod 644 "$CRON"
  echo "Installe. Version de reference : $(cat "$STATE/deployed")"
  echo "Production GitHub : $(git -C "$REPO" rev-parse origin/production)"
  echo "Verification toutes les 2 minutes. Journal : $STATE/deploy.log"
  ;;
*)
  echo "Usage : sudo sh install-autodeploy.sh cle|installer [commit-de-reference]"; exit 1 ;;
esac
