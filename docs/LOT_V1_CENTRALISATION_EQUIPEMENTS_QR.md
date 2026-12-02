# Lot V1 - Centralisation des equipements SCR Code / SCR Gestion

Date: 2026-07-19

## Objectif

Commencer la fusion fonctionnelle de SCR Code et SCR Gestion en centralisant la creation des equipements.

Avant ce lot, SCR Code pouvait lire la base centrale via l'API, mais la creation d'un nouvel equipement restait principalement locale au navigateur.

## Travaux realises

- Conservation des identifiants techniques API pour les clients et sites synchronises.
- Creation d'un payload central pour `/api/equipment-assets`.
- Envoi des nouveaux equipements SCR Code vers SQLite via l'API centrale.
- Liaison automatique avec le client et le site quand ils existent dans la base centrale.
- Conservation du QR permanent avec l'identifiant de l'equipement.
- Synchronisation de la liste apres creation.
- Fallback local maintenu uniquement si l'application n'est pas servie via HTTP/API.
- Message explicite si la session est expiree ou si l'utilisateur n'est pas connecte.

## Controle effectue

Creation testee depuis l'interface SCR Code:

- client: `RECETTE TERRAIN SCR`
- site: `RECETTE TERRAIN - SITE DEMO`
- numero de serie de test: `SN-CENTRAL-CODEX-001`
- resultat: equipement cree dans `equipment_assets`
- nettoyage: equipement de test supprime apres verification

Recette V1 relancee:

- Clients -> Sites -> Equipements -> QR -> Planning -> Rapport -> Validation: OK

Controle base:

- integrite SQLite: OK
- sites Moov: 120
- equipements Moov: 120
- aucune donnee Moov modifiee

## Points importants pour l'utilisateur

Pour utiliser la creation centralisee, ouvrir SCR Code via:

```text
http://127.0.0.1:4173/scr-code/
```

ou depuis le menu de SCR Gestion.

Ne pas utiliser:

```text
file:///Users/josias/Documents/SCR - GESTION/public/scr-code/index.html
```

car le mode fichier ne peut pas envoyer les equipements vers l'API centrale.

## Prochain lot recommande

Centraliser aussi:

- modification d'equipement;
- photos et fichiers dans un stockage commun;
- historique equipement complet;
- creation client/site depuis SCR Code vers la base centrale;
- suppression progressive du stockage local navigateur.
