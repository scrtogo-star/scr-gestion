# Lot V1 - Lien équipements vers interventions terrain

Date : 2026-07-19

## Objectif

Stabiliser le premier flux opérationnel de la V1 :

`Équipement -> Rapport terrain -> Historique équipement`

Le technicien doit pouvoir partir d'une fiche équipement, créer un rapport terrain prérempli, puis alimenter automatiquement le dossier de vie de l'équipement après enregistrement.

## Sauvegarde avant modification

Sauvegarde restaurable créée avant le lot :

`backups/20260719-165055-pre-v1-equipment-intervention/`

Résultat :

- sauvegarde restaurable : oui ;
- clients : 2 ;
- sites : 121 ;
- équipements : 125 ;
- rapports : 1 ;
- utilisateurs : 5.

## Développement réalisé

### Depuis la fiche équipement

Ajout d'une action sur la fiche équipement :

- `Démarrer rapport` pour le profil technicien ;
- message de restriction pour les profils non techniciens.

Le bouton respecte la règle métier V1 :

- le technicien peut créer un rapport terrain ;
- les autres profils peuvent consulter ou préparer l'intervention, mais ne créent pas le rapport terrain à la place du technicien.

### Préremplissage du rapport terrain

Lorsqu'un technicien démarre un rapport depuis un équipement, le formulaire reprend automatiquement :

- le type de mission `Maintenance préventive` ;
- le client ;
- le site ;
- la latitude et la longitude si elles existent ;
- l'équipement contrôlé ;
- le code permanent de l'équipement ;
- la famille, la capacité, la marque et les informations de tournée disponibles.

### Recherche ou scan depuis le rapport

Le formulaire de rapport terrain contient maintenant un champ dédié :

`Scanner ou rechercher un équipement`

Le technicien peut :

- scanner un QR Code permanent ;
- saisir directement un code équipement ;
- choisir un équipement connu dans la liste de suggestions ;
- ajouter l'équipement au rapport sans ressaisie.

Le système évite l'ajout du même équipement plusieurs fois dans un rapport.

### Validation des rapports

Un premier workflow de validation V1 est disponible :

- le rapport créé par le technicien reste en `Brouillon` ;
- le technicien peut le passer en `Soumis validation` ;
- une tâche est créée automatiquement pour la Direction ;
- la Direction peut passer le rapport en `Validé` ;
- la Direction peut aussi demander une `Correction demandée`.

Le technicien ne peut pas valider lui-même son rapport.

### Historique automatique

Après enregistrement du rapport terrain, le serveur met à jour automatiquement l'équipement concerné :

- ajout d'un événement `Rapport terrain` dans l'historique ;
- lien vers l'identifiant du rapport ;
- enregistrement du numéro de rapport ;
- résultat du contrôle ;
- notes du technicien ;
- mise à jour de l'état de l'équipement ;
- recalcul de la prochaine maintenance lorsque l'intervention est terminée.

### Historique équipement amélioré

La fiche équipement affiche maintenant une chronologie technique plus exploitable :

- synthèse du dernier événement ;
- nombre de rapports terrain liés ;
- nombre d'événements atelier ;
- nombre d'événements d'import ou de création ;
- date et heure complètes ;
- source de l'événement ;
- utilisateur ;
- détail technique ;
- accès direct au rapport PDF lorsqu'un événement vient d'un rapport terrain.

Les événements sont colorés selon leur nature :

- vert : création, import ou état conforme ;
- orange : surveillance, recharge ou correctif ;
- rouge : critique, hors service ou remplacement.

Exemple testé :

- dernière maintenance : `2026-07-19` ;
- fréquence : `6 mois` ;
- prochaine maintenance recalculée : `2027-01-19`.

### Actions correctives automatiques

Le moteur de règles crée désormais des tâches plus précises dans le Centre d'actions lorsqu'un rapport contient :

- une anomalie ouverte ;
- une anomalie avec devis requis ;
- un équipement critique ;
- un équipement nécessitant recharge, remplacement, devis ou correctif ;
- une intervention partielle ou non terminée.

Pour un rapport avec une anomalie critique et un équipement à remplacer, le système génère :

- une tâche générale `Analyser rapport terrain` ;
- une tâche `Action corrective` liée à l'anomalie ;
- une tâche `Suivi équipement` liée à l'équipement concerné.

Les priorités et échéances sont reprises automatiquement depuis l'anomalie lorsque l'information existe.

## Tests réalisés

- contrôle syntaxique client : `node --check public/app.js` ;
- contrôle syntaxique serveur : `node --check server.js` ;
- vérification HTTP `app.js` : `200` ;
- vérification HTTP `styles.css` : `200` ;
- création temporaire d'un utilisateur technicien ;
- connexion API avec le profil technicien ;
- création temporaire d'un équipement fictif ;
- création d'un rapport terrain terminé lié à cet équipement ;
- vérification de l'historique équipement ;
- vérification du recalcul de la prochaine maintenance ;
- test de transition rapport `Brouillon -> Soumis validation` avec un profil technicien ;
- test de transition rapport `Soumis validation -> Validé` avec un profil Direction ;
- vérification de la tâche automatique de validation Direction ;
- test de création automatique de tâches depuis anomalie critique ;
- test de création automatique de tâches depuis équipement critique avec devis ;
- suppression des données temporaires ;
- contrôle final des compteurs ;
- contrôle d'intégrité SQLite : `ok`.

## Données vérifiées après nettoyage

| Élément | Nombre |
|---|---:|
| Clients | 2 |
| Sites | 121 |
| Équipements | 125 |
| Rapports | 1 |
| Utilisateurs | 5 |
| Événements dossier | 6 |
| Tâches workflow | 1 |

Les données Moov restent conservées.

## Fichiers modifiés

- `public/app.js`
- `server.js`
- `public/styles.css`

## Prochaine étape V1 recommandée

Poursuivre avec la stabilisation du workflow terrain :

1. renforcer la validation des rapports ;
2. créer une vue historique par équipement plus lisible ;
3. relier les anomalies aux actions correctives ;
4. préparer le rapport PDF final à partir des données terrain consolidées ;
5. préparer la validation Direction / Responsable technique des rapports.
