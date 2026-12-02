# Lot V1 - Console rapports terrain

Date : 2026-07-19

## Objectif

Rendre la liste des rapports terrain utilisable comme une vraie console de travail.

Les techniciens doivent retrouver rapidement leurs brouillons, corrections et rapports transmis.

La Direction doit identifier rapidement les rapports à valider, incomplets ou prêts à archiver.

## Sauvegarde avant modification

Sauvegarde restaurable créée avant le lot :

`backups/20260719-172522-pre-v1-report-list-workbench/`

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

### Indicateurs de rapports

La vue `Rapports` affiche maintenant :

- rapports visibles / total ;
- rapports à valider ;
- rapports en correction ;
- équipements contrôlés ;
- rapports signés.

### Recherche

Ajout d'un moteur de recherche sur :

- numéro de rapport ;
- client ;
- email client ;
- site ;
- technicien ;
- type de rapport ;
- résumé.

### Filtres

Ajout de filtres :

- par statut ;
- par type de rapport.

Les filtres sont appliqués côté interface et ne modifient aucune donnée.

### Qualité visible dans la liste

Chaque rapport affiche maintenant les points qualité à traiter :

- signature client manquante ;
- heures incomplètes ;
- GPS non renseigné ;
- absence d'équipement ou anomalie structurée ;
- intervention non terminée.

Lorsqu'aucun point bloquant n'est détecté, le rapport affiche `Dossier prêt`.

## Droits d'accès

Les règles existantes restent inchangées :

- le technicien voit uniquement ses rapports ;
- le technicien ne voit aucun prix, devis, facture, paiement ou marge ;
- la Direction conserve la validation des rapports soumis.

## Tests réalisés

- contrôle syntaxique client : `node --check public/app.js` ;
- contrôle syntaxique serveur : `node --check server.js` ;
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
| Utilisateurs | 5 |
| Tâches workflow | 1 |
| Événements dossier | 6 |
| Sites Moov | 120 |
| Équipements Moov | 120 |
| Données temporaires `TEST-V1-E2E` | 0 |

Les données Moov restent conservées.

## Fichiers modifiés

- `public/app.js`

## Prochaine étape V1 recommandée

Stabiliser le formulaire de rapport terrain par type de mission :

- champs vraiment adaptés à Maintenance, Dépannage, Installation, Audit, Visite technique, Recherche de fuite, Essais, Formation, Incident HSE ;
- meilleure aide à la saisie ;
- préremplissage depuis planning et équipement ;
- continuité vers validation Direction et PDF client.
