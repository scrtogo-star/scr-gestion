# Recette V1 - Parcours complet SCR

Date : 2026-07-19

## Objectif

Vérifier automatiquement le parcours prioritaire de la V1 :

`Client -> Site -> Équipement -> QR -> Planning -> Rapport terrain -> Validation Direction -> Historique équipement -> Aperçu PDF`

Cette recette permet de confirmer que les modules stabilisés fonctionnent ensemble et que les données Moov restent protégées.

## Sauvegarde avant ajout de la recette

Sauvegarde restaurable créée avant l'ajout du script :

`backups/20260719-170913-pre-v1-e2e-recette-script/`

Résultat :

- sauvegarde restaurable : oui ;
- clients : 2 ;
- sites : 121 ;
- équipements : 125 ;
- rapports : 1 ;
- utilisateurs : 5.

## Script

Fichier :

`scripts/recette_v1_e2e.py`

Commande :

```bash
/Users/josias/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/bin/python3 scripts/recette_v1_e2e.py --base-url http://127.0.0.1:4173
```

## Données temporaires

Le script utilise uniquement des données préfixées :

`TEST-V1-E2E`

Utilisateurs temporaires :

- `test-v1-e2e-tech@scr.local`
- `test-v1-e2e-manager@scr.local`

Toutes les données temporaires sont supprimées en fin de recette.

## Contrôles effectués

La recette vérifie :

- création d'un client ;
- création d'un site rattaché au client ;
- création d'un équipement rattaché au client et au site ;
- calcul automatique de la prochaine maintenance ;
- recherche de l'équipement par QR / identifiant permanent ;
- création d'une intervention planifiée ;
- création d'un rapport terrain par un technicien ;
- mise à jour automatique de l'historique équipement ;
- mise à jour de la dernière maintenance ;
- recalcul de la prochaine maintenance ;
- soumission du rapport pour validation ;
- création de la tâche Direction ;
- disponibilité de l'aperçu rapport ;
- présence de la fiche qualité V1 dans le rapport ;
- présence du code équipement dans le rapport ;
- présence du statut de validation interne dans le rapport ;
- validation Direction ;
- passage automatique du planning au statut `réalisé` ;
- lien automatique du planning vers le rapport validé ;
- clôture automatique de la tâche Direction ;
- intégrité SQLite.

## Résultat du dernier passage

Résultat :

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

## Vérification après nettoyage

État confirmé après exécution :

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
| Aspects environnementaux temporaires | 0 |
| Données `TEST-V1-E2E` restantes | 0 |
| Sites Moov | 120 |
| Équipements Moov | 120 |

`PRAGMA integrity_check` : `ok`

## Utilisation recommandée

Lancer cette recette après chaque modification importante sur :

- Clients ;
- Sites ;
- Équipements ;
- SCR QR ;
- rapports terrain ;
- planning ;
- validation Direction ;
- PDF de rapport ;
- historique équipement.

Si la recette échoue, corriger avant de poursuivre la V1.
