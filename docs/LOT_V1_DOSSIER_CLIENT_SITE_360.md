# Lot V1 - Dossier client et site 360

Date : 2026-07-19

## Objectif

Renforcer la vue client pour que SCR puisse suivre un client sans naviguer dans plusieurs menus.

Le dossier client doit relier :

- sites ;
- équipements ;
- interventions ouvertes ;
- rapports terrain ;
- devis ;
- factures.

## Sauvegarde avant modification

Sauvegarde restaurable créée avant le lot :

`backups/20260719-180739-pre-v1-client-site-360-ops/`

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

### Indicateurs client

La fiche client affiche maintenant :

- sites ;
- équipements ;
- rapports ;
- interventions ouvertes ;
- rapports à valider ;
- devis ;
- factures.

### Sites et activité

Ajout d'un tableau `Sites et activité` indiquant pour chaque site :

- nombre d'équipements ;
- nombre d'interventions ouvertes ;
- nombre de rapports.

### Équipements suivis

Ajout d'un tableau opérationnel `Équipements suivis`.

Chaque équipement affiche :

- code ;
- type ;
- site ;
- statut ;
- bouton `Dossier`.

Le bouton ouvre directement le dossier de vie de l'équipement.

### Rapports liés

Ajout d'un tableau `Rapports liés` avec :

- date ;
- type ;
- numéro ;
- statut ;
- bouton `Aperçu`.

## Impact métier

La fiche client devient un point d'entrée plus proche d'un ERP métier :

`Client -> Sites -> Équipements -> Interventions -> Rapports -> Devis / Factures`

Cela réduit la recherche manuelle et facilite le suivi d'un client comme Moov, AGL, PIA ou tout autre grand compte.

## Tests réalisés

- contrôle syntaxique client : `node --check public/app.js` ;
- contrôle syntaxique serveur : `node --check server.js` ;
- vérification HTTP de l'application : `200` ;
- recette V1 complète : `ok` ;
- contrôle d'intégrité SQLite : `ok` ;
- contrôle final des compteurs ;
- vérification absence de données `TEST-V1-E2E` ;
- vérification absence de `scripts/__pycache__`.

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
| Sites Moov | 120 |
| Équipements Moov | 120 |
| Données temporaires `TEST-V1-E2E` | 0 |

Les données Moov restent conservées.

## Fichiers modifiés

- `public/app.js`

## Prochaine étape V1 recommandée

Préparer le rapport global de recette V1 provisoire :

- lots terminés ;
- preuves de tests ;
- données Moov ;
- limites restantes avant production ;
- prochaines corrections prioritaires.
