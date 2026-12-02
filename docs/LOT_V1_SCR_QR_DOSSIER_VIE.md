# Lot V1 - SCR QR et dossier de vie équipement

Date : 2026-07-19

## Objectif

Renforcer le parcours terrain :

`QR -> Fiche équipement -> Historique -> Rapport terrain`

Le module SCR QR ne doit pas être seulement un outil de calcul. Il doit devenir une porte d'entrée opérationnelle vers le dossier de vie de l'équipement.

## Sauvegarde avant modification

Sauvegarde restaurable créée avant le lot :

`backups/20260719-170322-pre-v1-scrqr-life-file/`

Résultat :

- sauvegarde restaurable : oui ;
- clients : 2 ;
- sites : 121 ;
- équipements : 125 ;
- rapports : 1 ;
- utilisateurs : 5.

## Développement réalisé

### Fiche SCR QR enrichie

La fiche SCR QR affiche maintenant les données centrales de l'équipement :

- client ;
- site ;
- type ;
- capacité ;
- marque ;
- numéro de série ;
- statut ;
- fréquence de maintenance ;
- dernière maintenance ;
- prochaine maintenance ;
- coordonnées GPS ;
- identifiant QR permanent.

### Dossier de vie depuis SCR QR

Une section `Historique de l'équipement` a été ajoutée dans SCR QR.

Elle reprend la chronologie technique déjà disponible sur la fiche équipement :

- date et heure ;
- type d'événement ;
- utilisateur ;
- détail technique ;
- origine rapport terrain, atelier, import ou création.

### Liens opérationnels

Depuis SCR QR :

- l'utilisateur peut ouvrir le dossier équipement central ;
- le technicien peut démarrer un rapport terrain prérempli depuis l'équipement scanné.

### Lien QR direct

La plateforme comprend maintenant les liens de type :

`#equipment/CODE_EQUIPEMENT`

Un lien QR scanné peut donc ouvrir directement le module SCR QR sur l'équipement concerné.

## Tests réalisés

- contrôle syntaxique client : `node --check public/app.js` ;
- contrôle syntaxique serveur : `node --check server.js` ;
- vérification HTTP page principale : `200` ;
- vérification HTTP `app.js` : `200` ;
- contrôle d'intégrité SQLite : `ok` ;
- vérification des compteurs Moov après modification.

## Données vérifiées

| Élément | Nombre |
|---|---:|
| Sites | 121 |
| Équipements | 125 |
| Sites Moov | 120 |
| Équipements Moov | 120 |
| Équipements temporaires | 0 |

Les données Moov restent conservées sans modification.

## Fichiers modifiés

- `public/app.js`
- `public/styles.css`

## Prochaine étape V1 recommandée

Poursuivre avec la consolidation des rapports terrain :

1. permettre une meilleure recherche d'équipements directement dans le formulaire de rapport ;
2. améliorer le rapport PDF client à partir des équipements, anomalies et photos ;
3. créer une vue de validation Direction plus ciblée sur les rapports soumis ;
4. préparer les tests de bout en bout `Client -> Site -> Équipement -> QR -> Rapport -> Historique`.
