# Publication automatique SCR Gestion

## Principe
- `main` : branche de travail. Claude y propose les modifications.
- `production` : ce qui doit être en ligne. **Seul Josias la fait avancer** (fusion d'une « Pull Request » sur GitHub).
- Sur le serveur, `scr-autodeploy.sh` vérifie `production` toutes les 2 minutes. À chaque nouvelle version :
  contrôle de syntaxe → sauvegarde de la base → image de retour arrière → publication → vérification
  → retour arrière automatique si l'application ne répond pas.
- Le serveur n'a qu'une clé **en lecture seule** sur le dépôt. GitHub n'a aucun accès au serveur.

## Vérifier
- Version en ligne : https://app.scrtogo.com/version.json
- Journal (serveur) : `/opt/scr-app/autodeploy/deploy.log`

## Retour arrière manuel (serveur)
```sh
docker images scr-app-rollback          # liste des points de retour
docker tag scr-app-rollback:<TAG> scr-app-app
docker compose -f /opt/scr-app/docker-compose.prod.yml up -d --no-deps --no-build app
```
Sauvegardes de base : `/app/data/pre-<TAG>.sqlite` dans le conteneur.

## Installation (une seule fois)
Double-cliquer sur `INSTALLER-publication-automatique.command` (Mac de Josias, clé du serveur).
Une modification de `scr-autodeploy.sh` ne s'applique qu'après réinstallation (`install-autodeploy.sh installer`).
