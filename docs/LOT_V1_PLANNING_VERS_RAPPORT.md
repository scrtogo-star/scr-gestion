# Lot V1 - Préremplissage Planning vers Rapport

Date : 2026-07-19

## Objectif

Réduire la double saisie entre une intervention planifiée et le rapport terrain.

Lorsqu'un technicien sélectionne un bon d'exécution ou une intervention planifiée dans le formulaire de rapport, l'application doit réutiliser les informations déjà disponibles.

## Sauvegarde avant modification

Sauvegarde restaurable utilisée avant ce lot :

`backups/20260719-172711-pre-v1-report-mission-guides/`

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

### Préremplissage enrichi

Depuis une intervention planifiée, le rapport récupère maintenant :

- type de mission ;
- client ;
- email client ;
- site ;
- date planifiée ;
- coordonnées GPS du site si disponibles ;
- résumé de mission structuré ;
- consignes du planning ;
- équipements du site issus du registre central.

### Équipements du site

Lorsque le site planifié correspond à un site du registre central, les équipements actifs du site sont ajoutés automatiquement au rapport.

L'utilisateur peut ensuite modifier ou retirer les équipements avant enregistrement.

### Message de confirmation

Le formulaire affiche un bandeau indiquant :

- date du bon d'exécution ;
- client ;
- site ;
- nombre d'équipements ajoutés.

### Action directe depuis le planning

Ajout d'un bouton `Rapport` dans le tableau Planning.

Ce bouton ouvre directement le formulaire de rapport avec l'intervention déjà sélectionnée.

Le formulaire applique alors automatiquement le préremplissage client, site, GPS, résumé et équipements.

### Clôture automatique après validation

Quand la Direction valide un rapport lié à une intervention planifiée :

- le planning passe automatiquement au statut `réalisé` ;
- le champ `sourceReportId` du planning reçoit l'identifiant du rapport validé ;
- une note `Rapport valide` est ajoutée au planning ;
- un événement dossier est enregistré côté planning ;
- un événement dossier est enregistré côté rapport.

## Impact métier

Ce lot rapproche le logiciel d'un vrai workflow :

`Planning -> Intervention terrain -> Rapport -> Validation -> Historique équipement`

Le technicien gagne du temps et les informations client/site/équipements restent cohérentes entre les modules.

## Droits d'accès

Aucun changement sur les droits :

- le technicien voit uniquement les interventions qui lui sont affectées ;
- le technicien ne voit aucun devis, facture, paiement, marge ou prix ;
- la Direction et les profils autorisés conservent la gestion globale du planning.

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

- `public/app.js`
- `server.js`
- `scripts/recette_v1_e2e.py`

## Prochaine étape V1 recommandée

Afficher plus clairement dans le Centre d'actions les interventions planifiées qui attendent encore leur rapport terrain.
