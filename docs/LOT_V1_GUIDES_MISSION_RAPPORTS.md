# Lot V1 - Guides de mission dans les rapports terrain

Date : 2026-07-19

## Objectif

Rendre le formulaire de rapport terrain plus professionnel et plus utile au technicien.

Lorsqu'un technicien choisit un type de mission, le formulaire doit lui rappeler les points essentiels à vérifier, les livrables attendus et les pièces jointes utiles.

## Sauvegarde avant modification

Sauvegarde restaurable créée avant le lot :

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

### Guides par type de mission

Ajout d'un référentiel `REPORT_TYPE_WORKFLOWS` pour les types de rapports V1 :

- maintenance préventive ;
- dépannage ;
- installation ;
- audit sécurité incendie ;
- visite technique avant devis ;
- recherche de fuite d'eau ;
- essais et mesures ;
- formation ;
- incident HSE ;
- rapport journalier.

### Carte méthode dans le formulaire

Le formulaire affiche maintenant, selon le type choisi :

- la mission sélectionnée ;
- les points à vérifier ;
- les livrables attendus ;
- les pièces jointes recommandées.

### Interface responsive

La carte méthode est organisée en colonnes sur ordinateur et passe en une seule colonne sur tablette/téléphone.

## Impact métier

Cette amélioration aide le technicien à ne pas oublier les informations essentielles sur le terrain.

Elle réduit les rapports incomplets et prépare mieux la validation Direction, le PDF client et la transformation des anomalies en actions ou devis.

## Droits d'accès

Aucun changement sur les droits :

- le technicien reste limité aux rapports, équipements, QR, atelier technique et planning autorisé ;
- le technicien ne voit aucun devis, facture, paiement, marge ou prix ;
- la Direction conserve les validations.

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

Stabiliser le préremplissage `Planning -> Intervention terrain -> Rapport`, afin que le technicien parte d'une intervention planifiée et n'ait presque rien à ressaisir.
