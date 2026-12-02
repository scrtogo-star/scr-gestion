# Lot - Stabilisation et refonte SCR Gestion

Date: 2026-07-23

## Objectif

Stabiliser et refondre progressivement SCR Gestion sans suppression de donnees, sans modification irreversible et sans demarrer le site public.

La phase actuelle concerne uniquement:

- l'audit de l'architecture existante;
- l'uniformisation future de l'interface de `app.scrtogo.com`;
- la securisation des roles et permissions;
- la preparation du Portail Client sans ouverture generale;
- la preparation du futur module Gestion documentaire / QHSE dans la meme application.

## Etat observe

### Application

L'application est une plateforme Node.js monolithique:

- backend principal: `server.js`;
- interface SCR Gestion: `public/app.js`;
- module SCR Code: `public/scr-code/app.js`;
- module SCR QR public/equipement: `public/scr-qr/app.js`;
- base locale actuelle: `data/scr.sqlite`;
- stockage fichiers local: `data/uploads`;
- scripts de sauvegarde et production dans `deploy/scripts`.

### Modules deja presents

La base contient deja les tables principales suivantes:

- `users`;
- `clients`;
- `client_sites`;
- `equipment_assets`;
- `reports`;
- `planning_items`;
- `workshop_items`;
- `uploaded_files`;
- `quotes`;
- `invoices`;
- `suppliers`;
- `expenses`;
- `spare_parts`;
- `environmental_aspects`;
- `workflow_tasks`;
- `dossier_events`;
- `app_settings`.

### Donnees locales observees

Controle en lecture seule:

- clients: 3;
- sites: 122;
- equipements: 128;
- rapports: 1;
- fichiers centralises: 0;
- utilisateurs: 6.

Repartition des roles locaux:

- `manager`: 1;
- `sales`: 1;
- `accountant`: 2;
- `technician`: 2.

### Production

Controle HTTP en lecture seule effectue:

- `https://app.scrtogo.com`: HTTP 200;
- `https://app.scrtogo.com/scr-code/`: HTTP 200;
- `https://app.scrtogo.com/scr-qr/`: HTTP 200;
- HTTPS actif avec en-tetes de securite de base.

## Points forts actuels

- Les donnees Clients -> Sites -> Equipements existent deja dans la base centrale.
- SCR Code est deja partiellement connecte a l'API centrale.
- Les techniciens sont deja exclus des devis, factures, marges et paiements dans les routes critiques.
- Les suppressions clients/sites/equipements fonctionnent plutot comme archivage controle avec confirmation.
- Les modules rapports, atelier, devis, factures, EAIE, planning, workflow et pieces detachees existent deja.
- Les dossiers d'evenements permettent de construire une vraie tracabilite.

## Ecarts a corriger

### 1. Roles trop limites

Le code utilise aujourd'hui principalement:

- `technician`;
- `sales`;
- `accountant`;
- `manager`.

La cible validee doit integrer:

- Admin SCR;
- Direction;
- QHSE;
- Technicien;
- Client;
- Responsable Client;
- Commercial;
- Comptabilite.

La correction doit etre progressive, avec migration de roles sans casser les comptes existants.

### 2. Permissions dispersees

Les droits sont verifies a plusieurs endroits du code avec des conditions directes comme:

- `user.role === "manager"`;
- `["sales", "manager"].includes(user.role)`;
- `["accountant", "manager"].includes(user.role)`.

La cible est de creer un controle centralise:

- une matrice de permissions;
- des fonctions communes cote serveur;
- un filtrage coherent du menu cote interface;
- des tests automatiques par role.

### 3. Portail Client non structure

Le Portail Client doit etre prepare mais non ouvert par defaut.

Il faut ajouter:

- role `client`;
- role `client_manager`;
- rattachement obligatoire a un client;
- filtrage strict par client;
- feature flag pour masquer le portail tant qu'il n'est pas pilote.

### 4. QHSE encore melange au commercial

Le module EAIE existe, mais il est actuellement rattache aux profils `sales` et `manager`.

La cible est de creer un vrai role QHSE avec acces:

- EAIE;
- audits;
- actions correctives;
- documents QHSE;
- rapports et equipements;
- sans acces automatique aux prix, marges, factures ou paiements.

### 5. Interface a uniformiser

Le menu est encore separe en blocs SCR Gestion / SCR QR / SCR ERP.

La cible est un ERP unique:

- menu lateral fixe;
- modules metier coherents;
- meme style visuel partout;
- meme logique de boutons, tableaux, formulaires et statuts.

## Architecture cible proposee

### Socle commun

- Authentification;
- roles et permissions;
- utilisateurs;
- clients;
- sites;
- equipements;
- fichiers;
- documents;
- historique;
- notifications;
- centre d'actions.

### Modules metier

- Accueil;
- Centre d'actions;
- Tableau de bord;
- Clients & Sites;
- Equipements & QR;
- Planning;
- Interventions & Rapports;
- Atelier SCR;
- Commercial;
- Comptabilite;
- QHSE;
- Documents;
- Utilisateurs;
- Parametres.

### Portail Client

Prepare dans la meme application mais masque par defaut.

Acces limite a:

- ses propres sites;
- ses propres equipements;
- ses rapports publies;
- ses documents partages;
- ses demandes d'intervention.

## Matrice de permissions cible

| Module | Admin SCR | Direction | QHSE | Commercial | Comptabilite | Technicien | Responsable Client | Client |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Accueil | Oui | Oui | Oui | Oui | Oui | Oui | Oui | Oui |
| Centre d'actions | Oui | Oui | Oui | Oui | Oui | Oui | Limite | Limite |
| Tableau de bord | Oui | Oui | QHSE | Commercial | Finance | Terrain | Client | Client |
| Clients & Sites | Oui | Oui | Lecture | Oui | Lecture | Lecture limite | Son compte | Son compte |
| Equipements & QR | Oui | Oui | Oui | Lecture | Lecture | Oui | Ses equipements | Ses equipements |
| Planning | Oui | Oui | Lecture | Oui | Non | Ses interventions | Demandes | Demandes |
| Rapports | Oui | Validation | Oui | Lecture | Non | Creation/consultation propres | Rapports publies | Rapports publies |
| Atelier SCR | Oui | Oui | Lecture | Opportunites | Facturation | Taches affectees | Non | Non |
| Commercial | Oui | Oui | Non | Oui | Lecture devis | Non | Non | Non |
| Comptabilite | Oui | Oui | Non | Non | Oui | Non | Non | Non |
| QHSE | Oui | Oui | Oui | Non | Non | Contribution limitee | Documents publies | Documents publies |
| Documents | Oui | Oui | Oui | Oui | Oui | Techniques | Documents publies | Documents publies |
| Utilisateurs | Oui | Oui limite | Non | Non | Non | Non | Utilisateurs client | Non |
| Parametres | Oui | Limite | Non | Non | Non | Non | Non | Non |

## Nouveau menu propose

### Admin SCR / Direction

- Accueil
- Centre d'actions
- Tableau de bord
- Clients & Sites
- Equipements & QR
- Planning
- Interventions & Rapports
- Atelier SCR
- Commercial
- Comptabilite
- QHSE
- Documents
- Utilisateurs
- Parametres

### Technicien

- Accueil
- Mes interventions
- Scan QR / Equipements
- Nouveau rapport
- Atelier SCR
- Mes rapports
- Documents techniques

### QHSE

- Accueil
- Tableau QHSE
- Audits & inspections
- EAIE
- Actions correctives
- Rapports
- Documents
- Equipements

### Commercial

- Accueil
- Centre d'actions
- Clients & Sites
- Opportunites
- Devis
- Rapports terrain
- Documents commerciaux

### Comptabilite

- Accueil
- Centre d'actions
- Factures
- Paiements
- Impayes
- Fournisseurs
- Depenses
- Exports

### Responsable Client / Client

- Accueil client
- Mes sites
- Mes equipements
- Rapports
- Documents
- Demandes d'intervention
- Contacts SCR

## Maquette fonctionnelle du tableau de bord

### Direction / Admin SCR

En haut:

- interventions aujourd'hui;
- rapports a valider;
- anomalies critiques;
- maintenances en retard;
- devis en attente;
- factures impayees.

Zone centrale:

- interventions par mois;
- taux de conformite equipements;
- anomalies par gravite;
- maintenances prevues et en retard.

Colonne droite:

- alertes prioritaires;
- validations en attente;
- activite recente;
- taches creees automatiquement.

### Technicien

- interventions du jour;
- rapports incomplets;
- equipements atelier a traiter;
- retards;
- bouton rapide Scanner QR;
- bouton rapide Nouveau rapport.

### QHSE

- actions correctives ouvertes;
- audits prevus;
- non-conformites critiques;
- EAIE a reviser;
- documents QHSE a valider.

### Client

- sites suivis;
- equipements suivis;
- prochaine maintenance;
- derniers rapports publies;
- demandes ouvertes.

## Ordre de developpement recommande

1. Sauvegarde complete avant changement.
2. Creation d'un module central `permissions` cote serveur.
3. Ajout progressif des nouveaux roles sans supprimer les anciens.
4. Migration douce des libelles de roles dans l'interface.
5. Nouveau menu unifie selon les permissions.
6. Preparation du Portail Client derriere un parametre desactive.
7. Separation QHSE du module commercial.
8. Tests automatiques par role.
9. Revue avant deploiement.

## Decision requise avant modification

La proposition suivante est consideree comme validee fonctionnellement:

- conserver les roles internes Commercial et Comptabilite;
- ajouter Admin SCR, QHSE, Client et Responsable Client;
- ne pas ouvrir le Portail Client tant que la phase pilote n'est pas validee;
- ne pas demarrer le site public dans ce lot.

Prochaine action technique apres validation operationnelle:

- creer une sauvegarde;
- ajouter la matrice de permissions centralisee;
- adapter le menu sans supprimer les routes existantes;
- lancer les tests par role.
