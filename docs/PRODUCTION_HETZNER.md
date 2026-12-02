# Dossier de Production - Plateforme SCR Hetzner

Derniere mise a jour : 13/07/2026

## 1. Plateforme

- Hebergeur : Hetzner Cloud
- Serveur : `scr-app`
- OS : Ubuntu 24.04 LTS
- IP publique : `178.104.43.62`
- Domaine application prevu : `app.scrtogo.com`
- Utilisateur d'administration serveur : `scr`
- Acces SSH : cle obligatoire
- Connexion root directe : desactivee
- Authentification SSH par mot de passe : desactivee

URL de test actuelle :

```text
https://app.scrtogo.com/
```

## 2. Architecture Actuelle

```text
Internet
  |
  | HTTP 80 / HTTPS 443
  v
Nginx container
  |
  | reverse proxy interne
  v
SCR Gestion container Node.js
  |
  | base applicative actuelle
  v
SQLite persistant dans volume Docker

PostgreSQL container
  |
  | prepare pour evolution future
  v
Volume Docker postgres
```

Services Docker :

- `scr-nginx` : reverse proxy public
- `scr-app` : application SCR Gestion
- `scr-postgres` : PostgreSQL prepare pour migration future
- `scr-certbot` : generation et renouvellement Let's Encrypt

Point important : l'application utilise encore SQLite comme base principale. PostgreSQL est installe, surveille et sauvegarde, mais la migration applicative vers PostgreSQL reste une etape future.

## 3. Domaines Cibles

La plateforme est preparee pour centraliser progressivement l'infrastructure SCR chez Hetzner :

- `www.scrtogo.com` : site institutionnel
- `app.scrtogo.com` : application SCR Gestion / SCR ERP
- `api.scrtogo.com` : API future
- `files.scrtogo.com` : fichiers, rapports et documents

`app.scrtogo.com` est actif en HTTPS avec Let's Encrypt.
Le futur site web dispose deja d'une structure statique preparee dans `deploy/www` et d'une configuration Nginx desactivee dans `deploy/nginx/conf.d/scr-www.http.conf.disabled`.

DNS attendu pour activer HTTPS :

```text
app.scrtogo.com A 178.104.43.62
app.scrtogo.com AAAA 2a01:4f8:1c16:f532::1
```

Le fichier `docs/DOMAIN_ARCHITECTURE.md` detaille les enregistrements DNS actuels et futurs.

## 4. Securite Serveur

Mesures appliquees :

- Pare-feu UFW actif
- Ports ouverts : SSH, HTTP 80, HTTPS 443
- `fail2ban` installe
- Acces SSH par cle active
- Connexion root directe desactivee
- Connexion SSH par mot de passe desactivee
- Utilisateur `scr` cree pour l'administration
- Redemarrage automatique des conteneurs Docker active

Verifier SSH :

```bash
ssh -i ~/.ssh/scr_hetzner_ed25519 scr@178.104.43.62
```

Verifier la configuration SSH effective :

```bash
sudo sshd -T | egrep '^(passwordauthentication|kbdinteractiveauthentication|permitrootlogin|pubkeyauthentication)'
```

Valeurs attendues :

```text
permitrootlogin no
pubkeyauthentication yes
passwordauthentication no
kbdinteractiveauthentication no
```

## 5. Pare-feu

Verifier :

```bash
sudo ufw status
```

Regles attendues :

```text
OpenSSH ALLOW
80/tcp ALLOW
443/tcp ALLOW
```

## 6. Exploitation Docker

Dossier de production :

```bash
cd /opt/scr-gestion
```

Voir les conteneurs :

```bash
docker ps
docker compose -f docker-compose.prod.yml --env-file .env ps
```

Voir les logs :

```bash
docker compose -f docker-compose.prod.yml --env-file .env logs -f app
docker compose -f docker-compose.prod.yml --env-file .env logs -f nginx
docker compose -f docker-compose.prod.yml --env-file .env logs -f postgres
```

Redemarrer les services :

```bash
docker compose -f docker-compose.prod.yml --env-file .env restart
```

Redeployer apres modification du code :

```bash
cd /opt/scr-gestion
docker compose -f docker-compose.prod.yml --env-file .env up -d --build
```

Tester l'application :

```bash
curl -I http://178.104.43.62/
```

## 7. Sauvegardes

Sauvegardes automatiques configurees dans :

```text
/etc/cron.d/scr-backups
```

Planification :

- SQLite : tous les jours a 02:15
- PostgreSQL : tous les jours a 02:30

Dossiers :

```text
/backups/sqlite
/backups/postgres
```

Tester une sauvegarde SQLite :

```bash
cd /opt/scr-gestion
sudo BACKUP_DIR=/backups/sqlite ./deploy/scripts/backup-sqlite.sh
```

Tester une sauvegarde PostgreSQL :

```bash
cd /opt/scr-gestion
sudo BACKUP_DIR=/backups/postgres ./deploy/scripts/backup-postgres.sh
```

Lister les sauvegardes :

```bash
ls -lh /backups/sqlite
ls -lh /backups/postgres
```

## 8. Restauration

Restaurer SQLite, base actuellement utilisee par l'application :

```bash
cd /opt/scr-gestion
sudo ./deploy/scripts/restore-sqlite.sh /backups/sqlite/scr-sqlite-YYYYMMDD-HHMMSS.sqlite.gz
```

Restaurer PostgreSQL :

```bash
cd /opt/scr-gestion
sudo ./deploy/scripts/restore-postgres.sh /backups/postgres/scr-postgres-YYYYMMDD-HHMMSS.sql.gz
```

Avant toute restauration :

1. Faire une sauvegarde de securite.
2. Arreter l'application si necessaire.
3. Restaurer.
4. Redemarrer les conteneurs.
5. Tester la connexion et les modules critiques.

## 9. HTTPS Let's Encrypt

Script d'activation automatique :

```text
/opt/scr-gestion/deploy/scripts/enable-app-https.sh
```

Cron configure :

```text
/etc/cron.d/scr-https
```

Fonctionnement :

1. Le script verifie que `app.scrtogo.com` pointe vers `178.104.43.62`.
2. Si le DNS est pret, il demande ou verifie le certificat Let's Encrypt.
3. Il cree la configuration SSL Nginx.
4. Il recharge Nginx.

Etat actuel :

```text
https://app.scrtogo.com/ actif
http://app.scrtogo.com/ redirige vers https://app.scrtogo.com/
Certificat Let's Encrypt valide jusqu'au 11/10/2026
HSTS actif sur app.scrtogo.com
```

Execution manuelle :

```bash
sudo APP_DIR=/opt/scr-gestion \
  DOMAIN=app.scrtogo.com \
  EXPECTED_IP=178.104.43.62 \
  LETSENCRYPT_EMAIL=administration@scrtogo.com \
  /opt/scr-gestion/deploy/scripts/enable-app-https.sh
```

Renouvellement automatique :

```text
Tous les jours a 03:17
```

## 10. Comptes Applicatifs

Les comptes de demonstration ont ete desactives.
Mise a jour : les comptes de demonstration et les donnees d'exemple ont ete supprimes de la base de production. L'application est configuree avec `DISABLE_SEED_USERS=1` afin d'empecher leur recreation automatique.

Comptes de production crees :

- `administration@scrtogo.com` : Direction / Administrateur
- `direction@scrtogo.com` : Direction
- `comptabilite@scrtogo.com` : Comptable
- `commercial@scrtogo.com` : Commercial
- `technicien@scrtogo.com` : Technicien

Les mots de passe ne doivent pas etre stockes dans ce document. Les modifier depuis le module `Utilisateurs` apres premiere connexion.

## 11. Commandes de Controle Rapide

Etat general :

```bash
uptime
df -h
free -h
docker ps
sudo ufw status
systemctl is-active docker
systemctl is-active fail2ban
```

Test application :

```bash
curl -I http://178.104.43.62/
```

Test logs application :

```bash
cd /opt/scr-gestion
docker compose -f docker-compose.prod.yml --env-file .env logs --tail=100 app
```

Test sauvegardes :

```bash
ls -lh /backups/sqlite /backups/postgres
```

## 12. Recommandations de Maintenance

Actions hebdomadaires :

- Verifier que l'application repond.
- Verifier les logs Docker.
- Verifier les sauvegardes recentes.
- Verifier l'espace disque.

Actions mensuelles :

- Tester une restauration sur un environnement separe.
- Appliquer les mises a jour systeme.
- Verifier les utilisateurs actifs.
- Desactiver les comptes non utilises.
- Exporter une copie des sauvegardes hors du serveur Hetzner.

Actions avant production definitive :

- Pointer `app.scrtogo.com` vers le serveur.
- Activer et tester HTTPS.
- Mettre en place une strategie de sauvegarde externe.
- Migrer l'application de SQLite vers PostgreSQL.
- Ajouter une supervision externe HTTP.
- Ajouter une surveillance disque et memoire.
- Prevoir un serveur de staging avant les grosses mises a jour.

## 13. Points Restants Avant Production Complete

La plateforme est utilisable en test de production, mais les points suivants restent importants avant de la considerer comme definitive :

- Migration SQLite vers PostgreSQL.
- Voir le plan detaille dans `docs/MIGRATION_SQLITE_POSTGRES.md`.
- Domaine et HTTPS actifs.
- Sauvegardes externalisees hors serveur.
- Politique de rotation des mots de passe.
- Journalisation applicative plus structuree.
- Supervision externe avec alertes email/SMS.
- Separation future des sous-domaines `www`, `app`, `api` et `files`.
- Gestion documentaire/fichiers sur stockage dedie si le volume augmente.
