# Architecture Domaines SCR

## Objectif

Centraliser progressivement l'infrastructure SCR chez Hetzner.

## Domaines cibles

| Domaine | Role | Statut |
| --- | --- | --- |
| app.scrtogo.com | Application SCR Gestion / ERP | Pret apres DNS + HTTPS |
| www.scrtogo.com | Site institutionnel SCR | Architecture preparee |
| scrtogo.com | Redirection ou site principal | Architecture preparee |
| api.scrtogo.com | API future | A developper |
| files.scrtogo.com | Fichiers, rapports, documents | A developper |
| mail.scrtogo.com | Messagerie future | A etudier avec prudence |

## DNS a creer maintenant

Chez le gestionnaire DNS actuel du domaine :

| Type | Nom | Valeur | TTL |
| --- | --- | --- | --- |
| A | app | 178.104.43.62 | 600 ou Auto |
| AAAA | app | 2a01:4f8:1c16:f532::1 | 600 ou Auto |

L'enregistrement AAAA est optionnel mais recommande si l'IPv6 reste active sur le serveur.

## DNS futurs

| Type | Nom | Valeur |
| --- | --- | --- |
| A | www | 178.104.43.62 |
| AAAA | www | 2a01:4f8:1c16:f532::1 |
| A | @ | 178.104.43.62 |
| AAAA | @ | 2a01:4f8:1c16:f532::1 |
| A | api | 178.104.43.62 |
| AAAA | api | 2a01:4f8:1c16:f532::1 |
| A | files | 178.104.43.62 |
| AAAA | files | 2a01:4f8:1c16:f532::1 |
| A | mail | 178.104.43.62 |
| AAAA | mail | 2a01:4f8:1c16:f532::1 |

## Note sur mail.scrtogo.com

La messagerie doit etre migree avec prudence. Avant de remplacer GoDaddy pour les emails, il faudra preparer :

- enregistrements MX ;
- SPF ;
- DKIM ;
- DMARC ;
- reverse DNS de l'IP serveur ;
- filtrage antispam ;
- sauvegarde des boites mail ;
- procedure de migration sans interruption.

Il est recommande de ne pas activer `mail.scrtogo.com` tant que ces points ne sont pas valides.

## Activation HTTPS

Le script `/opt/scr-gestion/deploy/scripts/enable-app-https.sh` verifie automatiquement le DNS de `app.scrtogo.com`.
Si le domaine pointe vers `178.104.43.62`, il genere le certificat Let's Encrypt et active HTTPS.
