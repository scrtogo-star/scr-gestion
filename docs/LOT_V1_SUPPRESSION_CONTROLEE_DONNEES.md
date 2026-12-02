# Lot V1 - Suppression controlee des donnees

Date : 2026-07-19

## Objectif

Permettre a SCR de supprimer ou retirer des donnees visibles lorsque cela est necessaire, sans risquer une perte accidentelle des donnees operationnelles, des historiques techniques ou des donnees Moov deja importees.

## Sauvegarde avant intervention

Sauvegarde creee avant le lot :

- `backups/20260719-201723-pre-delete-equipment-feature`

Controle avant et apres intervention :

- Base SQLite : `PRAGMA integrity_check = ok`
- Sites Moov : 120
- Equipements Moov : 120

## Fonctionnalite ajoutee

### Equipements SCR QR

Un bouton `Supprimer / archiver` est disponible dans la fiche detail d'un equipement SCR QR.

Comportement :

- l'utilisateur doit saisir exactement le code de l'equipement ;
- si le code est incorrect, l'action est refusee ;
- si le code est correct, l'equipement est archive dans la base centrale ;
- l'equipement archive n'apparait plus dans les listes actives SCR QR ;
- l'action est tracee dans l'historique dossier.

### Regle de securite

La route API d'archivage des equipements est reservee au role `manager` / Direction.

Les techniciens ne peuvent pas supprimer, archiver, voir les devis, les factures, les prix ou les marges.

## Choix technique

La V1 utilise un archivage logique :

- `active = 0` dans `equipment_assets`

Ce choix est volontaire. Il evite une suppression definitive immediate et conserve la possibilite de restaurer ou auditer l'historique si necessaire.

## Tests realises

Test API avec utilisateur Direction :

1. Creation d'un equipement temporaire `DELETE-TEST-001`.
2. Tentative d'archivage avec mauvais code : refusee.
3. Archivage avec le code exact : accepte.
4. Verification `active = 0`.
5. Nettoyage definitif de l'equipement temporaire de test.
6. Controle final de la base.

Resultat final :

- `delete_test_remaining = 0`
- `moov_sites = 120`
- `moov_assets = 120`
- `integrity_check = ok`

## A completer apres V1

Les suppressions plus larges doivent etre ajoutees progressivement avec validation fonctionnelle :

- suppression / archivage d'un site ;
- suppression / archivage d'un client ;
- restauration d'un equipement archive ;
- ecran d'administration des donnees archivees ;
- export de sauvegarde avant suppression importante ;
- regles de cascade bloquees par defaut lorsque des rapports, interventions, devis ou factures existent.

Principe recommande :

> Archiver par defaut. Supprimer definitivement uniquement par un administrateur, avec sauvegarde complete et confirmation explicite.
