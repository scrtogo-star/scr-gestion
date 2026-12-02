# Lot V1 - Registre central des équipements

Date : 2026-07-19

## Objectif

Poursuivre la V1 après la migration Moov en rendant les équipements exploitables depuis l'application principale SCR Gestion.

Le module `Équipements` doit devenir le point d'entrée central pour :

- retrouver un équipement ;
- consulter son client et son site ;
- voir son QR Code permanent ;
- consulter sa tournée, son ordre de passage et ses coordonnées GPS ;
- suivre sa maintenance ;
- consulter son historique.

## Sauvegarde avant modification

Sauvegarde restaurable créée avant le lot :

`backups/20260719-164622-pre-v1-equipment-ui/`

Résultat :

- sauvegarde restaurable : oui ;
- intégrité SQLite : `ok` ;
- clients : 2 ;
- sites : 121 ;
- équipements : 125 ;
- utilisateurs : 5.

## Développement réalisé

### Interface principale

Le menu `Équipements` affiche désormais un registre central basé sur la table `equipment_assets`.

Fonctions ajoutées :

- KPI équipements ;
- nombre de sites couverts ;
- nombre d'équipements Moov ;
- maintenances à venir dans 30 jours ;
- GPS à vérifier ;
- répartition par famille d'équipement ;
- recherche par code, client, site, tournée, GPS ou statut ;
- filtre par client ;
- filtre par famille ;
- liste des équipements ;
- fiche de vie détaillée ;
- QR Code visuel ;
- bouton pour ouvrir l'équipement dans SCR QR ;
- historique équipement.

### SCR QR intégré

La page SCR QR intégrée utilise maintenant en priorité les équipements provenant de la base centrale.

Les anciens exemples restent seulement en secours si aucun équipement central n'est disponible.

### Fiche client 360

La fiche client affiche désormais les équipements provenant de la base centrale, et non uniquement ceux trouvés dans les rapports.

## Données vérifiées

État de la base après développement :

| Élément | Nombre |
|---|---:|
| Utilisateurs | 5 |
| Clients | 2 |
| Sites | 121 |
| Équipements | 125 |
| Équipements Moov | 120 |

`PRAGMA integrity_check` : `ok`

## Tests réalisés

- contrôle syntaxique serveur : `node --check server.js` ;
- contrôle syntaxique client : `node --check public/app.js` ;
- récupération HTTP de `app.js` : `200` ;
- récupération HTTP de `styles.css` : `200` ;
- API équipements testée avec un compte temporaire local ;
- compte temporaire supprimé après test ;
- intégrité SQLite confirmée après suppression.

## Fichiers modifiés

- `public/app.js`
- `public/styles.css`

## Prochaine étape V1 recommandée

Stabiliser le lien `Équipements -> Interventions terrain`.

Priorités :

1. permettre de créer une intervention depuis une fiche équipement ;
2. préremplir automatiquement client, site et équipement ;
3. permettre au technicien de scanner/rechercher un équipement ;
4. enregistrer le contrôle terrain directement dans l'historique de l'équipement ;
5. faire remonter les anomalies vers validation et rapport.
