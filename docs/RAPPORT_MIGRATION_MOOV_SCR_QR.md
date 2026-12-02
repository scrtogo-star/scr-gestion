# Rapport de sprint - Sécurisation Moov et consolidation SCR QR

Date : 2026-07-19

## Objectif

Sécuriser les données Moov, importer les 120 sites du Road Book dans la base centrale et raccorder SCR QR à l'API de SCR Gestion.

## Sauvegardes

### Avant migration

Sauvegarde restaurable :

`backups/20260719-162236-v1-pre-migration/`

Résultat :

- intégrité SQLite : `ok`
- restauration depuis dump SQL : `ok`
- compteurs restaurés identiques aux compteurs source

Compteurs avant migration :

| Élément | Nombre |
|---|---:|
| Clients | 1 |
| Sites | 1 |
| Équipements | 5 |
| Rapports | 1 |
| Devis | 1 |
| Factures | 3 |
| Atelier | 2 |
| Utilisateurs | 5 |

### Après migration

Sauvegarde restaurable :

`backups/20260719-162512-post-moov-migration/`

Résultat :

- intégrité SQLite : `ok`
- restauration depuis dump SQL : `ok`
- compteurs restaurés identiques aux compteurs source

## Migration Moov

Fichier source :

`public/scr-code/imports/Road_Book_Deploiement_Extincteurs_MOOV.xlsx`

Feuille utilisée :

`Affectation complète`

Rapport technique généré :

`data/import-reports/IMP-MOOV-20260719-162240.json`

Résultat :

| Élément | Avant | Après | Créé |
|---|---:|---:|---:|
| Clients | 1 | 2 | 1 |
| Sites | 1 | 121 | 120 |
| Équipements | 5 | 125 | 120 |

Contrôle Moov :

| Élément Moov | Nombre |
|---|---:|
| Sites Moov en base centrale | 120 |
| Équipements Moov en base centrale | 120 |
| Coordonnées GPS manquantes | 2 |
| Coordonnées GPS à confirmer | 3 |

Les informations conservées pour chaque site Moov incluent :

- numéro de site source ;
- nom du site ;
- latitude / longitude ;
- latitude / longitude source ;
- tournée ;
- ordre de passage ;
- statut GPS ;
- observations ;
- identifiant d'import.

Chaque site Moov dispose également d'un équipement initial de type `Extincteur`, avec :

- code équipement unique ;
- QR Code ;
- lien QR ;
- rattachement client ;
- rattachement site ;
- fréquence de maintenance par défaut : 6 mois ;
- prochaine maintenance calculée ;
- historique de création.

## Consolidation API SCR QR

Routes ajoutées côté serveur :

- `GET /api/equipment-assets`
- `POST /api/equipment-assets`
- `GET /api/equipment-assets/:code`
- `GET /api/equipment-assets/lookup?code=...`
- `GET /api/scr-qr/bootstrap`

SCR QR a été adapté pour charger les données centrales via :

`GET /api/scr-qr/bootstrap`

Comportement prévu :

- si SCR QR est ouvert depuis la plateforme avec une session valide, il charge clients, sites et équipements depuis la base centrale ;
- si SCR QR est ouvert en fichier local, il conserve le fonctionnement autonome par `localStorage`.

## Tests réalisés

### Base de données

`PRAGMA integrity_check` : `ok`

Compteurs après suppression du compte temporaire de test :

| Élément | Nombre |
|---|---:|
| Utilisateurs | 5 |
| Clients | 2 |
| Sites | 121 |
| Équipements | 125 |
| Sites Moov | 120 |
| Équipements Moov | 120 |

### API

Connexion API testée avec un compte temporaire local, supprimé après validation.

Résultats :

- `/api/clients` : Moov Africa Togo visible ;
- `/api/sites` : 121 sites visibles, dont 120 Moov ;
- `/api/equipment-assets` : 125 équipements visibles, dont 120 Moov ;
- `/api/scr-qr/bootstrap` : renvoie 2 clients, 121 sites, 125 équipements ;
- ouverture directe d'un équipement Moov validée avec `EXT-MOOV-ADAN-001` ;
- lookup atelier/QR validé avec `EXT-MOOV-ADAN-001`.

Exemple équipement testé :

`EXT-MOOV-ADAN-001`

Résultat :

- client : Moov Africa Togo ;
- site : ADANKA ;
- tournée : T05 ;
- ordre : 6 ;
- GPS : validé ;
- prochaine maintenance : 2027-01-19.

## Fichiers modifiés ou ajoutés

- `server.js`
- `public/scr-code/app.js`
- `scripts/backup_v1_data.py`
- `scripts/import_moov_roadbook.py`
- `docs/RAPPORT_MIGRATION_MOOV_SCR_QR.md`

## Points importants

La migration n'a pas supprimé les données existantes.

Les données Moov sont maintenant dans la base centrale SQLite et non uniquement dans le navigateur.

SCR QR reste compatible avec son ancien mode local, mais peut maintenant lire les données centrales lorsqu'il est ouvert depuis la plateforme.

## Prochaine étape V1 recommandée

Finaliser le module `Équipements` dans l'interface principale :

1. afficher clairement Clients -> Sites -> Équipements ;
2. ouvrir une fiche équipement complète ;
3. afficher QR Code, tournée, GPS, historique et prochaine maintenance ;
4. ajouter recherche par code équipement ;
5. préparer le lien vers intervention terrain.

Cette étape doit venir avant les modules V2/V3.
