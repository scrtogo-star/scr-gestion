# Lot V1 - Validation rapport et clôture planning

Date : 2026-07-19

## Objectif

Automatiser la fin d'intervention lorsqu'un rapport terrain lié au planning est validé par la Direction.

Le logiciel ne doit pas laisser une intervention planifiée en attente alors que son rapport terrain est déjà validé.

## Sauvegarde avant modification

Sauvegarde restaurable créée avant le lot :

`backups/20260719-173123-pre-v1-report-validation-planning-close/`

Résultat :

- sauvegarde restaurable : oui ;
- clients : 2 ;
- sites : 121 ;
- équipements : 125 ;
- rapports : 1 ;
- devis : 1 ;
- factures : 3 ;
- atelier : 2 ;
- utilisateurs : 5.

## Développement réalisé

### Automatisation serveur

Lorsqu'un rapport passe au statut `Validé` :

- si le rapport possède un `sourcePlanningId`, l'intervention planifiée est retrouvée ;
- le planning passe au statut `réalisé` ;
- le planning reçoit le lien `sourceReportId` vers le rapport validé ;
- une note `Rapport valide` est ajoutée au planning ;
- les événements dossier sont enregistrés côté planning et côté rapport.

### Sécurité métier

Le planning annulé reste annulé.

Les rapports sans planning ne déclenchent aucune modification de planning.

### Recette automatisée étendue

La recette V1 crée désormais :

- un client temporaire ;
- un site temporaire ;
- un équipement temporaire ;
- une intervention planifiée temporaire ;
- un rapport lié à cette intervention ;
- une validation Direction.

Elle vérifie ensuite que le planning est automatiquement passé à `réalisé`.

## Tests réalisés

- contrôle syntaxique client : `node --check public/app.js` ;
- contrôle syntaxique serveur : `node --check server.js` ;
- contrôle Python : `py_compile scripts/recette_v1_e2e.py` ;
- vérification HTTP de l'application : `200` ;
- recette V1 bout en bout : `ok` ;
- contrôle final des compteurs ;
- vérification absence de données `TEST-V1-E2E` ;
- contrôle d'intégrité SQLite : `ok`.

## Résultat de la recette automatisée

```json
{
  "ok": true,
  "reportNumber": "RAP-2026-0001",
  "assetCode": "TEST-V1-E2E-EXT-001",
  "checks": [
    "client cree",
    "site cree",
    "equipement cree",
    "lookup QR valide",
    "rapport cree",
    "historique equipement mis a jour",
    "rapport soumis",
    "apercu rapport disponible",
    "contenu rapport verifie",
    "rapport valide",
    "planning realise automatiquement",
    "tache validation cloturee"
  ]
}
```

## Données vérifiées après nettoyage

| Élément | Nombre |
|---|---:|
| Clients | 2 |
| Sites | 121 |
| Équipements | 125 |
| Rapports | 1 |
| Planning | 2 |
| Utilisateurs | 5 |
| Tâches workflow | 1 |
| Événements dossier | 6 |
| Sites Moov | 120 |
| Équipements Moov | 120 |
| Données temporaires `TEST-V1-E2E` | 0 |

Les données Moov restent conservées.

## Fichiers modifiés

- `server.js`
- `scripts/recette_v1_e2e.py`
- `docs/RECETTE_V1_E2E.md`
- `docs/LOT_V1_PLANNING_VERS_RAPPORT.md`

## Prochaine étape V1 recommandée

Améliorer le Centre d'actions pour afficher :

- interventions planifiées sans rapport ;
- rapports brouillon à terminer ;
- rapports soumis en attente de validation ;
- interventions réalisées et archivées.
