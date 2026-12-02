# Lot V1 - Vue Recette V1

Date : 2026-07-19

## Objectif

Ajouter une vue de pilotage simple pour contrôler l'avancement opérationnel de la V1.

Cette vue permet à la Direction ou aux profils de gestion de vérifier rapidement le parcours prioritaire :

`Client -> Site -> Équipement -> QR -> Historique -> Rapport -> Validation -> PDF`

## Sauvegarde avant modification

Sauvegarde restaurable créée avant le lot :

`backups/20260719-171912-pre-v1-recette-view/`

Résultat :

- sauvegarde restaurable : oui ;
- clients : 2 ;
- sites : 121 ;
- équipements : 125 ;
- rapports : 1 ;
- utilisateurs : 5.

## Développement réalisé

### Menu Recette V1

Ajout d'une entrée `Recette V1` dans le menu latéral pour les profils autorisés à voir les modules de gestion.

Le technicien ne voit pas cette vue.

### Tableau de contrôle V1

La vue affiche :

- progression globale de la recette ;
- nombre de sites Moov protégés ;
- nombre d'équipements Moov ;
- état des étapes Client, Site, Équipement, QR, Historique, Rapports, Validation, PDF ;
- état de propreté des données temporaires de recette.

### Commande de recette automatisée

La vue affiche la commande officielle pour relancer la recette complète :

```bash
/Users/josias/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/bin/python3 scripts/recette_v1_e2e.py --base-url http://127.0.0.1:4173
```

Un bouton permet de copier la commande.

### Impression

Un bouton `Imprimer` permet d'imprimer la vue de recette pour un contrôle interne ou une réunion de suivi.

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
| Aspects environnementaux | 0 |
| Sites Moov | 120 |
| Équipements Moov | 120 |
| Données temporaires `TEST-V1-E2E` | 0 |

Les données Moov restent conservées.

## Fichiers modifiés

- `public/app.js`
- `public/styles.css`

## Prochaine étape V1 recommandée

Poursuivre la stabilisation du module `Historique` et du parcours `Interventions terrain -> Rapports`, avec une attention particulière sur :

- consultation claire du dossier de vie de chaque équipement ;
- création de rapports depuis un équipement connu ;
- validation Direction ;
- qualité de l'aperçu PDF client ;
- absence de double saisie entre QR, équipement et rapport.
