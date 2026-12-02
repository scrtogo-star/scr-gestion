#!/bin/bash
# Publication SCR Gestion - portail multi-sociétés + planning devis (1er décembre 2026)
cd "$(dirname "$0")" || exit 1
KEY="$HOME/.ssh/scr_hetzner_ed25519"
SRV="root@178.104.43.62"
REL="/opt/scr-app/releases/20261201-portail-planning"
SSH="ssh -i $KEY -o ConnectTimeout=15 $SRV"
echo "=== 1/4 Verification de la version en ligne (lecture seule) ==="
$SSH "cd /opt/scr-app && sha256sum server.js public/app.js" | tee /tmp/scr-prod-hash.txt || { echo "Connexion au serveur impossible."; read -p "Entree pour fermer"; exit 1; }
EXP_S=$(shasum -a 256 backups/pre-multiclient-20261201/server.js | cut -d' ' -f1)
EXP_A=$(shasum -a 256 backups/pre-multiclient-20261201/app.js | cut -d' ' -f1)
grep -q "$EXP_S  server.js" /tmp/scr-prod-hash.txt && grep -q "$EXP_A  public/app.js" /tmp/scr-prod-hash.txt || {
  echo; echo "ARRET : la version en ligne differe de celle de ce Mac. Rien n'a ete modifie."; read -p "Entree pour fermer"; exit 1; }
echo "OK : versions identiques."
echo "=== 2/4 Envoi des fichiers ==="
$SSH "mkdir -p $REL/public $REL/deploy/scripts" || exit 1
scp -i "$KEY" server.js "$SRV:$REL/server.js" && \
scp -i "$KEY" public/app.js public/index.html "$SRV:$REL/public/" && \
scp -i "$KEY" deploy/portail-planning-20261201.Dockerfile "$SRV:$REL/deploy/" && \
scp -i "$KEY" deploy/scripts/deploy-portail-planning-20261201.sh "$SRV:$REL/deploy/scripts/" || { echo "Envoi echoue. Rien n'a ete publie."; read -p "Entree pour fermer"; exit 1; }
echo "=== 3/4 Sauvegarde, publication et redemarrage ==="
$SSH "sh $REL/deploy/scripts/deploy-portail-planning-20261201.sh" 2>&1 | tee "deploy/portail-planning-20261201-journal.txt"
echo "=== 4/4 Controle du site ==="
curl -s https://app.scrtogo.com/ | grep -o "app.js?v=[^\"]*"
echo; echo "Termine. Vous pouvez fermer cette fenetre et revenir dans Claude."
read -p "Entree pour fermer"
