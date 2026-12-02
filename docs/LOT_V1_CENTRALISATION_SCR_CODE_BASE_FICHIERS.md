# Lot V1 - Centralisation SCR Code vers base centrale et stockage fichiers

Date : 2026-07-19

## Objectif

Faire evoluer SCR Code pour qu'il devienne le module QR / Equipements de SCR ERP, avec une base centrale unique pour les donnees metier principales.

Priorites traitees :

- creation client centralisee ;
- creation site centralisee ;
- creation equipement centralisee ;
- QR permanent lie a l'equipement central ;
- stockage des photos en fichiers serveur au lieu de base64 pour les nouvelles photos d'equipement ;
- mise a jour centrale des equipements apres suivi terrain ou intervention SCR Code ;
- conservation d'un fallback local uniquement pour usage hors serveur ou secours.

## Sauvegarde avant intervention

Sauvegarde creee avant modification :

- `backups/20260719-203000-pre-central-files/scr.sqlite`

Controle de sauvegarde :

- `PRAGMA integrity_check = ok`
- Sites Moov : 120
- Equipements Moov : 120

## Modifications serveur

### Stockage fichiers

Ajout du dossier :

- `data/uploads/`

Ajout de la table :

- `uploaded_files`

Champs principaux :

- identifiant fichier ;
- nom original ;
- nom stocke ;
- chemin relatif ;
- type MIME ;
- usage / scope ;
- taille ;
- utilisateur ayant ajoute le fichier ;
- date d'ajout.

Routes ajoutees :

- `POST /api/files`
- `GET /api/files/:id/:nom`

Les fichiers autorises en V1 :

- images JPEG ;
- images PNG ;
- images WebP ;
- images GIF ;
- PDF.

Limite actuelle :

- 8 Mo par fichier.

### Equipements

Ajout de la route :

- `PATCH /api/equipment-assets/:code`

Cette route permet de mettre a jour :

- statut ;
- emplacement ;
- derniere maintenance ;
- prochaine maintenance ;
- frequence ;
- photos ;
- historique ;
- donnees de suivi terrain.

## Modifications SCR Code

### Creation client

Le formulaire `Nouveau client` cree maintenant le client via :

- `POST /api/clients`

### Creation site

Le formulaire `Nouveau site` cree maintenant le site via :

- `POST /api/sites`

Le site est rattache au client central via `clientId`.

### Creation equipement

Le formulaire `Nouvel equipement` cree l'equipement via :

- `POST /api/equipment-assets`

Les photos avant/apres sont envoyees via :

- `POST /api/files`

Puis la fiche equipement conserve uniquement le lien fichier propre :

- `/api/files/...`

### Suivi terrain et intervention

Les mises a jour d'equipement SCR Code utilisent maintenant :

- `PATCH /api/equipment-assets/:code`

Les photos terrain, signatures et documents sont envoyes dans le stockage fichiers lorsque l'equipement vient de la base centrale.

## Tests realises

### Test stockage fichiers

1. Connexion Direction.
2. Upload d'une image PNG de test via `POST /api/files`.
3. Verification du lien fichier via `GET /api/files/...`.
4. Resultat : `HTTP 200`, fichier servi correctement.

### Test Client -> Site -> Equipement -> QR

1. Creation client temporaire `CENTRAL TEST SCR`.
2. Creation site temporaire `CENTRAL TEST SITE`.
3. Creation equipement temporaire `CENTRAL-TEST-EQP-001`.
4. Verification :
   - clientId present ;
   - siteId present ;
   - photoBefore stockee en lien `/api/files/...`.
5. Nettoyage complet des donnees temporaires.

### Test mise a jour equipement

1. Creation equipement temporaire `PATCH-TEST-EQP-001`.
2. Mise a jour via `PATCH /api/equipment-assets/PATCH-TEST-EQP-001`.
3. Verification :
   - statut : `Maintenance requise` ;
   - frequence : 6 mois ;
   - derniere maintenance : `2026-07-19` ;
   - prochaine maintenance : `2027-01-19` ;
   - historique contient `PATCH central OK`.
4. Nettoyage complet des donnees temporaires.

## Controle final

Controle final apres nettoyage :

- `PRAGMA integrity_check = ok`
- Clients : 3
- Sites : 122
- Equipements actifs : 128
- Sites Moov : 120
- Equipements Moov : 120
- Donnees de test restantes : 0

## Ce qui reste a centraliser

Les points suivants restent a traiter progressivement :

- import Excel SCR Code vers API centrale, au lieu d'un import local navigateur ;
- brouillons hors ligne et synchronisation differee ;
- photos et fichiers des rapports complets vers `uploaded_files` ;
- module de restauration des fichiers et equipements archives ;
- journal utilisateur visible dans l'interface ;
- migration production PostgreSQL et stockage fichiers organise par client/site/equipement ;
- scan QR mobile plus fluide et mode hors ligne PWA en V2.

## Principe retenu

La V1 doit utiliser la base centrale comme source principale.

Le stockage local navigateur reste uniquement un cache ou un secours temporaire. Il ne doit plus etre considere comme la base de reference de SCR Code.
