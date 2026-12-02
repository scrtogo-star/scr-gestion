#!/bin/bash
# Installation unique de la publication automatique SCR Gestion (à double-cliquer sur le Mac).
cd "$(dirname "$0")" || exit 1
KEY="$HOME/.ssh/scr_hetzner_ed25519"
SRV="scr@178.104.43.62"
SSH="ssh -i $KEY -o ConnectTimeout=15 $SRV"
HERE="$(pwd)"
pause() { read -r -p "$1"; }

echo "=== 1/3 Envoi du script d'installation sur le serveur ==="
scp -i "$KEY" install-autodeploy.sh scr-autodeploy.sh "$SRV:/tmp/" || { echo "Connexion impossible."; pause "Entree pour fermer"; exit 1; }

echo "=== 2/3 Creation de la cle de lecture GitHub (lecture seule) ==="
$SSH "sh /tmp/install-autodeploy.sh cle" | tee "$HERE/cle-deploiement-github.pub" || { pause "Entree pour fermer"; exit 1; }
echo
echo ">>> Ecrivez a Claude : « cle prete ». Claude l'ajoute au depot GitHub."
pause ">>> Quand Claude confirme, appuyez sur Entree pour continuer..."

echo "=== 3/3 Installation ==="
$SSH "sh /tmp/install-autodeploy.sh installer" 2>&1 | tee "$HERE/installation-journal.txt"
echo
echo "Termine. Revenez dans Claude."
pause "Entree pour fermer"
