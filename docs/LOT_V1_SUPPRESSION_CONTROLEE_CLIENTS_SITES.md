# Lot V1 - Suppression controlee des clients et sites

Date : 2026-07-21

## Objectif

Permettre a la Direction SCR de supprimer ou retirer des informations client/site de l'interface, sans perdre accidentellement l'historique operationnel.

## Sauvegarde avant intervention

Sauvegarde creee avant modification :

- `backups/20260721-pre-delete-clients-sites/scr.sqlite`

Controle de sauvegarde :

- `PRAGMA integrity_check = ok`
- Clients : 3
- Sites : 122
- Equipements : 128
- Sites Moov : 120
- Equipements Moov : 120

## Fonctionnalites ajoutees

### Clients

Ajout de la route :

- `DELETE /api/clients/:id`

Regles :

- reserve a la Direction ;
- confirmation obligatoire par code client ou nom exact ;
- archivage logique : `active = 0` ;
- blocage si le client possede encore des sites actifs ou des equipements actifs.

### Sites

Ajout de la route :

- `DELETE /api/sites/:id`

Regles :

- reserve a la Direction ;
- confirmation obligatoire par code site ou nom exact ;
- archivage logique : `active = 0` ;
- blocage si le site possede encore des equipements actifs.

### Interface

Dans `Clients / Sites`, ajout des boutons :

- `Supprimer / archiver` sur chaque client ;
- `Supprimer / archiver` sur chaque site.

Ces boutons sont visibles uniquement pour le profil Direction.

## Tests realises

Donnees temporaires creees :

- client : `DELETE CLIENT TEST`
- site : `DELETE SITE TEST`
- equipement : `DELETE-CS-EQP-001`

Tests :

1. Tentative d'archivage du site avec equipement actif : bloquee.
2. Archivage de l'equipement : OK.
3. Archivage du site : OK.
4. Archivage du client : OK.
5. Nettoyage complet des donnees temporaires.

## Controle final

Apres nettoyage :

- `PRAGMA integrity_check = ok`
- Clients : 3
- Sites : 122
- Equipements : 128
- Sites Moov : 120
- Equipements Moov : 120
- Donnees de test restantes : 0

## Principe retenu

La suppression visible dans l'interface est un archivage logique.

La suppression definitive doit rester une action technique exceptionnelle, effectuee seulement apres sauvegarde complete et validation explicite.
