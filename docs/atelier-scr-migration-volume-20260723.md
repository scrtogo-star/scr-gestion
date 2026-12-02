# Migration Atelier SCR - Gestion en volume

Date : 23/07/2026

## Sauvegarde préalable

Point de restauration local créé avant modification :

`backups/20260723-pre-workshop-batch-migration/`

Contenu sauvegardé :

- `server.js`
- `public/app.js`
- `public/styles.css`
- `public/index.html`
- `data/scr.sqlite`

## Objectif

Adapter le module Atelier SCR au traitement réel en volume :

- un ordre atelier peut contenir plusieurs équipements ;
- chaque équipement conserve son QR, son identité et son historique ;
- les actions peuvent être appliquées en groupe ;
- les anciens enregistrements atelier restent conservés et compatibles.

## Changements techniques

Tables ajoutées :

- `workshop_orders`
- `workshop_order_items`

Migration non destructive :

- les lignes existantes de `workshop_items` sont conservées ;
- chaque ancienne fiche atelier est reliée à un ordre atelier de lot unique ;
- les données Moov ne sont pas modifiées.

API ajoutées :

- `POST /api/workshop-orders`
- `POST /api/workshop-orders/:id/bulk-status`
- `POST /api/workshop-orders/:id/bulk-assign`

## Verifications effectuees

Syntaxe :

- `node --check server.js`
- `node --check public/app.js`

Base de donnees :

- Moov : 1 client, 120 sites, 120 equipements avant/apres.
- Atelier : 2 anciennes fiches conservees, 2 ordres atelier generes.

Interface :

- ouverture de la page Atelier SCR ;
- affichage KPI Atelier ;
- affichage vue par ordres et vue par equipements ;
- ouverture et fermeture de la reception par lot ;
- absence d'erreur console sur la page Atelier.

Tests API :

- creation d'un lot de test ;
- changement de statut groupe ;
- affectation groupee a un technicien ;
- verification de l'historique individuel ;
- nettoyage des donnees de test uniquement.

## Points restants

Pour une version atelier complete, prevoir ensuite :

- documents PDF atelier par lot : bon de reception, bon de sortie, rapport client ;
- scan QR continu en mode mobile/tablette ;
- pagination ou chargement progressif pour les lots de plus de 100 equipements ;
- traitement individuel avance depuis un equipement du lot ;
- rattachement plus complet aux pieces detachees et au stock.
