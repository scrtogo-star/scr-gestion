# Lot V1 - Mes interventions technicien

Date : 2026-07-19

## Objectif

Donner au technicien une vue planning réellement utilisable sur le terrain.

Le technicien doit pouvoir voir ses interventions affectées, identifier les retards et démarrer directement un rapport depuis une mission planifiée, sans accéder à la création ou modification globale du planning.

## Sauvegarde avant modification

Sauvegarde restaurable créée avant le lot :

`backups/20260719-180553-pre-v1-technician-planning-view/`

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

### Menu technicien

Le menu du technicien affiche maintenant `Mes interventions`.

Cette entrée ouvre une vue dédiée au technicien connecté.

### Vue terrain

La vue affiche :

- interventions du jour ;
- interventions en retard ;
- interventions sans rapport ;
- interventions à venir ;
- consignes de mission ;
- client et site ;
- statut de l'intervention.

### Démarrage du rapport

Chaque intervention non réalisée et sans rapport dispose d'un bouton `Démarrer rapport`.

Ce bouton ouvre le formulaire de rapport avec l'intervention déjà sélectionnée.

Le préremplissage existant s'applique ensuite :

- type de mission ;
- client ;
- site ;
- email ;
- GPS si disponible ;
- résumé ;
- consignes ;
- équipements du site.

### Consultation du rapport

Lorsqu'une intervention possède déjà un rapport lié, la vue propose `Aperçu rapport`.

## Droits d'accès

Le technicien ne peut pas créer, modifier ou clôturer le planning global depuis cette vue.

Il peut uniquement :

- consulter ses interventions affectées ;
- démarrer un rapport terrain ;
- consulter l'aperçu d'un rapport lié.

Le technicien ne voit aucun devis, facture, paiement, marge ou prix.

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
- `public/styles.css`

## Prochaine étape V1 recommandée

Renforcer le dossier client et site :

- depuis un client, voir les interventions ouvertes ;
- voir les rapports liés ;
- voir les équipements du site ;
- démarrer un rapport depuis un site ou un équipement.
