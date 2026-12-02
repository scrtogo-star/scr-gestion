# Rapport global de recette V1 - SCR Plateforme Sécurité Incendie

Date : 2026-07-19

## Objectif de la V1

Stabiliser le socle opérationnel :

`Clients -> Sites -> Équipements -> QR -> Historique -> Planning -> Interventions terrain -> Rapports -> Validation`

La V1 doit être utilisable sans perte des données existantes, notamment les 120 sites Moov déjà importés.

## État général

La V1 dispose maintenant d'un parcours terrain complet et testé :

1. création client ;
2. création site ;
3. création équipement ;
4. recherche par QR / identifiant permanent ;
5. intervention planifiée ;
6. rapport terrain ;
7. mise à jour de l'historique équipement ;
8. soumission à la Direction ;
9. aperçu rapport ;
10. validation Direction ;
11. clôture automatique du planning ;
12. clôture de la tâche de validation.

## Lots V1 terminés

| Lot | Statut | Document |
|---|---|---|
| Migration et protection Moov | Terminé | `docs/RAPPORT_MIGRATION_MOOV_SCR_QR.md` |
| Équipements centralisés | Terminé | `docs/LOT_V1_EQUIPEMENTS_CENTRALISES.md` |
| Équipement -> intervention | Terminé | `docs/LOT_V1_EQUIPEMENT_INTERVENTION.md` |
| SCR QR dossier de vie | Terminé | `docs/LOT_V1_SCR_QR_DOSSIER_VIE.md` |
| Dossier de vie équipement UX | Terminé | `docs/LOT_V1_DOSSIER_VIE_EQUIPEMENT_UX.md` |
| Validation des rapports | Terminé | `docs/LOT_V1_VALIDATION_RAPPORTS.md` |
| Rapport client PDF | Terminé | `docs/LOT_V1_RAPPORT_CLIENT_PDF.md` |
| Fiche qualité formulaire rapport | Terminé | `docs/LOT_V1_FORMULAIRE_RAPPORT_QUALITE.md` |
| Console rapports terrain | Terminé | `docs/LOT_V1_CONSOLE_RAPPORTS_TERRAIN.md` |
| Guides de mission rapports | Terminé | `docs/LOT_V1_GUIDES_MISSION_RAPPORTS.md` |
| Planning vers rapport | Terminé | `docs/LOT_V1_PLANNING_VERS_RAPPORT.md` |
| Validation rapport -> planning réalisé | Terminé | `docs/LOT_V1_VALIDATION_RAPPORT_CLOTURE_PLANNING.md` |
| Centre d'actions terrain | Terminé | `docs/LOT_V1_CENTRE_ACTIONS_TERRAIN.md` |
| Mes interventions technicien | Terminé | `docs/LOT_V1_MES_INTERVENTIONS_TECHNICIEN.md` |
| Dossier client/site 360 | Terminé | `docs/LOT_V1_DOSSIER_CLIENT_SITE_360.md` |
| Vue recette V1 | Terminé | `docs/LOT_V1_VUE_RECETTE.md` |

## Recette automatisée

Script :

```bash
/Users/josias/.cache/codex-runtimes/codex-primary-runtime/dependencies/python/bin/python3 scripts/recette_v1_e2e.py --base-url http://127.0.0.1:4173
```

Dernier résultat :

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

## Contrôles de données

État vérifié après nettoyage de la recette :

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

`PRAGMA integrity_check` : `ok`

## Fonctionnalités V1 validées

### Clients et sites

- référentiel clients ;
- référentiel sites ;
- fiche client 360 ;
- synthèse sites, équipements, interventions, rapports, devis et factures ;
- accès direct au dossier équipement depuis la fiche client.

### Équipements et QR

- registre central des équipements ;
- identifiant permanent / QR ;
- recherche par QR ;
- dossier de vie équipement ;
- historique technique ;
- statut maintenance ;
- lien entre équipement et rapport.

### Planning et interventions terrain

- planning Direction / gestion ;
- vue `Mes interventions` pour technicien ;
- démarrage de rapport depuis planning ;
- préremplissage client, site, GPS, consignes et équipements ;
- clôture automatique du planning après validation du rapport.

### Rapports terrain

- types de missions V1 ;
- guides de mission ;
- photos et fichiers par section ;
- anomalies structurées ;
- équipements contrôlés ;
- fiche qualité avant enregistrement ;
- console de rapports ;
- aperçu PDF professionnel ;
- envoi email via client mail ;
- validation Direction.

### Centre d'actions

- actions terrain ouvertes ;
- interventions sans rapport ;
- brouillons à terminer ;
- rapports soumis ;
- corrections demandées ;
- tâches générées automatiquement.

## Éléments restant à finaliser avant production

Ces éléments ne bloquent pas le socle V1 testé, mais doivent être traités avant une utilisation production complète :

- revue visuelle manuelle sur ordinateur, tablette et téléphone ;
- test réel de téléversement photos/fichiers depuis téléphone ;
- test réel d'impression PDF avec plusieurs photos et plusieurs pages ;
- amélioration des exports Excel/PDF de suivi ;
- finalisation des comptes utilisateurs SCR réels et suppression des comptes de démonstration ;
- vérification complète des droits par rôle avec des utilisateurs réels ;
- migration définitive SQLite -> PostgreSQL pour production ;
- politique de sauvegarde automatisée et restauration testée en production ;
- supervision serveur et HTTPS définitif pour `app.scrtogo.com`.

## Recommandations avant mise en production

1. Faire une recette métier avec un technicien SCR sur téléphone.
2. Tester un vrai site Moov : QR -> équipement -> rapport -> validation -> PDF.
3. Tester une intervention planifiée par la Direction puis exécutée par le technicien.
4. Vérifier le rendu PDF avec photos terrain réelles.
5. Créer les comptes SCR définitifs.
6. Valider les rôles : technicien, commercial, comptabilité, Direction, administrateur.
7. Préparer la migration PostgreSQL avant volume important de données.
8. Conserver une sauvegarde restaurable avant chaque migration de production.

## Conclusion

Le socle V1 terrain est maintenant cohérent et testé.

La plateforme n'est plus une collection de formulaires isolés : les informations circulent entre clients, sites, équipements, QR, planning, rapports, historique et validation.

La prochaine étape doit être une recette métier réelle avec SCR sur des données terrain représentatives, puis la préparation de la production définitive.
