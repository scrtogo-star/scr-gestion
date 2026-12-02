# Lot V1 - Dossier de vie équipement

Date : 2026-07-19

## Objectif

Rendre la fiche équipement plus exploitable pour les techniciens, la Direction et les profils de gestion.

Le dossier de vie doit permettre de comprendre rapidement :

- l'état actuel de l'équipement ;
- la prochaine maintenance ;
- les rapports terrain liés ;
- les passages atelier ;
- les imports ou événements de création ;
- les événements internes de dossier.

## Sauvegarde avant modification

Sauvegarde restaurable créée avant le lot :

`backups/20260719-172257-pre-v1-equipment-history-ux/`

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

### Statut maintenance lisible

La fiche équipement affiche maintenant un bandeau de synthèse :

- `A jour` ;
- `A faire sous 30 jours` ;
- `En retard` ;
- `A planifier`.

Le statut est calculé à partir de la prochaine maintenance de l'équipement.

### Rapports liés

La fiche affiche le nombre de rapports terrain liés à l'équipement.

Lorsqu'un rapport est détecté, le dernier rapport apparaît dans la synthèse avec sa date.

### Chronologie enrichie

L'historique technique combine désormais :

- les événements stockés dans `equipment_assets.history` ;
- les événements globaux de type `equipment` dans `dossier_events` ;
- les rapports terrain liés à l'équipement, même si l'entrée n'était pas encore visible dans l'historique local.

### Filtres d'historique

Ajout de filtres dans la chronologie :

- Tout ;
- Rapport terrain ;
- Atelier ;
- Import ;
- Dossier.

Chaque filtre affiche son nombre d'événements.

### Impression de la fiche

Ajout d'un bouton `Imprimer fiche` dans l'historique technique.

## Droits d'accès

Le technicien conserve l'accès aux informations techniques de l'équipement.

Il ne voit pas les devis, factures, paiements ou marges.

Les événements de dossier globaux restent chargés uniquement pour les profils autorisés à voir les modules de gestion.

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
- `public/styles.css`

## Prochaine étape V1 recommandée

Renforcer le parcours `Interventions terrain -> Rapports` :

- vérifier les rapports par type de mission ;
- améliorer le préremplissage depuis l'équipement ;
- réduire les champs inutiles selon le type d'intervention ;
- sécuriser le cycle Brouillon -> Soumis validation -> Validé.
