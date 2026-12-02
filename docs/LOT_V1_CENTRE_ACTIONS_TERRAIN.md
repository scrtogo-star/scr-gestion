# Lot V1 - Centre d'actions terrain

Date : 2026-07-19

## Objectif

Rendre le Centre d'actions plus utile pour le pilotage quotidien des interventions terrain.

La page d'accueil doit afficher clairement les dossiers qui demandent une action :

- interventions planifiées sans rapport ;
- rapports brouillons à terminer ;
- rapports soumis en attente de validation ;
- rapports en correction ;
- interventions et rapports du jour.

## Sauvegarde avant modification

Sauvegarde restaurable créée avant le lot :

`backups/20260719-173453-pre-v1-action-center-terrain/`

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

### Cartes d'action Direction

Ajout de cartes dédiées :

- `Interventions sans rapport` ;
- `Rapports soumis à valider` ;
- `Rapports brouillons` ;
- `Corrections demandées`.

Ces cartes complètent les actions déjà existantes : devis, relances, factures, planning, atelier.

### Cartes d'action Technicien

Ajout de cartes dédiées :

- `Interventions sans rapport` ;
- `Corrections à traiter` ;
- `Brouillons à soumettre` ;
- `Rapports en validation`.

Le technicien reste limité à ses rapports, interventions affectées, atelier technique et équipements.

### Tableaux de suivi

Ajout de tableaux dans le Centre d'actions :

- interventions sans rapport ;
- rapports à terminer ;
- rapports soumis.

Ces tableaux affichent les dossiers concernés au lieu de montrer seulement un compteur.

### Compteur du jour

Pour le technicien, le compteur `Aujourd'hui` tient maintenant compte :

- des rapports du jour ;
- des interventions planifiées du jour non réalisées.

## Droits d'accès

Aucun changement sur les accès financiers :

- le technicien ne voit aucun devis, facture, paiement, marge ou prix ;
- la Direction conserve la vision globale ;
- les actions affichées respectent les données déjà chargées selon le rôle.

## Tests réalisés

- contrôle syntaxique client : `node --check public/app.js` ;
- contrôle syntaxique serveur : `node --check server.js` ;
- vérification HTTP de l'application : `200` ;
- contrôle d'intégrité SQLite : `ok` ;
- contrôle final des compteurs ;
- vérification absence de données `TEST-V1-E2E` ;
- vérification absence de `scripts/__pycache__`.

## Recette automatisée

La recette V1 complète a été relancée après ajout des crédits.

Parcours validé :

`Client -> Site -> Équipement -> QR -> Planning -> Rapport -> Validation -> Planning réalisé`

Résultat : `ok`.

Contrôles confirmés :

- client créé ;
- site créé ;
- équipement créé ;
- lookup QR valide ;
- rapport créé ;
- historique équipement mis à jour ;
- rapport soumis ;
- aperçu rapport disponible ;
- contenu rapport vérifié ;
- rapport validé ;
- planning réalisé automatiquement ;
- tâche validation clôturée.

## Données vérifiées après modification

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

Améliorer l'expérience de consultation du planning pour les techniciens :

- vue `Mes interventions du jour` ;
- bouton direct `Démarrer rapport` ;
- indication claire des missions en retard ;
- affichage du client, site, équipements prévus et consignes.
