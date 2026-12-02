#!/bin/sh
# Installation unique de la publication automatique, à lancer SUR LE SERVEUR
# en tant qu'utilisateur scr.
#   sh install-autodeploy.sh cle      -> crée la clé de lecture GitHub et l'affiche
#   sh install-autodeploy.sh installer -> clone le dépôt et active la vérification toutes les 2 min
# Aucune publication n'a lieu pendant l'installation : la version actuelle de la
# branche "production" est seulement marquée comme déjà en place.
set -eu
APP=/opt/scr-app
REPO=$APP/repo
STATE=$APP/autodeploy
KEY=$HOME/.ssh/scr_gestion_deploy
REMOTE=git@github-scr-gestion:scrtogo-star/scr-gestion.git

for cmd in git docker flock crontab ssh-keygen; do
  command -v "$cmd" >/dev/null || { echo "ARRET : '$cmd' manque sur le serveur."; exit 1; }
done

case "${1:-}" in
cle)
  mkdir -p "$HOME/.ssh" && chmod 700 "$HOME/.ssh"
  [ -f "$KEY" ] || ssh-keygen -q -t ed25519 -N "" -C "scr-app-autodeploy (lecture seule)" -f "$KEY"
  if ! grep -q "Host github-scr-gestion" "$HOME/.ssh/config" 2>/dev/null; then
    printf 'Host github-scr-gestion\n  HostName github.com\n  User git\n  IdentityFile %s\n  IdentitiesOnly yes\n' "$KEY" >> "$HOME/.ssh/config"
    chmod 600 "$HOME/.ssh/config"
  fi
  ssh-keygen -F github.com >/dev/null 2>&1 || ssh-keyscan -t ed25519 github.com >> "$HOME/.ssh/known_hosts" 2>/dev/null
  cat "$KEY.pub"
  ;;
installer)
  if [ -d "$REPO/.git" ]; then
    git -C "$REPO" fetch -q origin production
  else
    git clone -q --branch production "$REMOTE" "$REPO"
  fi
  mkdir -p "$STATE"
  cp "$REPO/deploy/auto/scr-autodeploy.sh" "$STATE/scr-autodeploy.sh"
  chmod +x "$STATE/scr-autodeploy.sh"
  [ -f "$STATE/deployed" ] || git -C "$REPO" rev-parse origin/production > "$STATE/deployed"
  LINE="*/2 * * * * $STATE/scr-autodeploy.sh"
  ( crontab -l 2>/dev/null | grep -v scr-autodeploy.sh; echo "$LINE" ) | crontab -
  echo "Installe. Version de reference : $(cat "$STATE/deployed")"
  echo "Verification toutes les 2 minutes. Journal : $STATE/deploy.log"
  ;;
*)
  echo "Usage : sh install-autodeploy.sh cle|installer"; exit 1 ;;
esac
