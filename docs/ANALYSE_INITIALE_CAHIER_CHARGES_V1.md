# Analyse initiale du cahier des charges global SCR

Date d'analyse : 2026-07-19

## Objectif

Ce document synthétise la première analyse du cahier des charges global **SCR - Plateforme Sécurité Incendie** et de l'application existante.

Le principe retenu est celui demandé dans le cahier des charges :

**Conserver -> Stabiliser -> Harmoniser -> Compléter -> Tester -> Mettre en production**

L'objectif n'est pas de reconstruire l'application, mais de protéger l'existant, sécuriser les données déjà créées et finaliser une V1 réellement utilisable.

## Sauvegarde réalisée avant analyse

Une sauvegarde locale a été créée avant toute analyse :

`backups/20260719-154703/`

Éléments sauvegardés :

- `data/scr.sqlite`
- `data/db.json`
- `public/scr-code/imports/Road_Book_Deploiement_Extincteurs_MOOV.xlsx`

Point important : cette sauvegarde couvre les fichiers présents dans le projet. Les données SCR QR enregistrées dans le navigateur via `localStorage` ne sont pas automatiquement incluses dans cette sauvegarde.

## Architecture actuelle observée

### Application principale SCR Gestion

- Backend : Node.js natif dans `server.js`
- Frontend : HTML/CSS/JavaScript dans `public/`
- Base locale : SQLite `data/scr.sqlite`
- Démarrage local : `npm start`
- Module de rôles déjà présent : technicien, commercial, comptable, direction
- Modules déjà présents dans la base :
  - utilisateurs
  - clients
  - sites
  - équipements
  - rapports
  - devis
  - factures
  - planning
  - atelier
  - pièces détachées
  - fournisseurs
  - dépenses
  - tâches workflow
  - événements dossier
  - aspects environnementaux

### SCR QR / SCR Code

SCR QR existe dans `public/scr-code/`.

Le fichier `public/scr-code/README.md` indique que cette version est encore autonome côté navigateur et que les données sont enregistrées dans `localStorage`.

C'est le principal point de vigilance : SCR QR doit être relié à l'API et à la base centrale avant toute migration importante.

## État des données constaté

Dans la base SQLite centrale :

| Élément | Volume actuel |
|---|---:|
| Utilisateurs | 5 |
| Clients | 1 |
| Sites | 1 |
| Équipements | 5 |
| Rapports | 1 |
| Devis | 1 |
| Factures | 3 |
| Atelier | 2 |
| Planning | 2 |

Le fichier Excel Moov est présent et sauvegardé :

`public/scr-code/imports/Road_Book_Deploiement_Extincteurs_MOOV.xlsx`

Analyse rapide du fichier :

- feuille `Affectation complète` : 123 lignes non vides ;
- tournées `T01` à `T08` ;
- le cahier des charges demande la protection des 120 sites Moov ;
- ces 120 sites ne sont pas visibles dans la base SQLite centrale actuelle.

Conclusion : les données Moov semblent être soit dans le fichier Excel, soit dans le `localStorage` du navigateur SCR QR, mais elles ne sont pas encore consolidées dans la base centrale.

## Ce qui est déjà réalisé

### Fonctionnel ou bien avancé

- Connexion sécurisée avec rôles.
- Menu différencié selon les rôles.
- Masquage des données commerciales et comptables pour les techniciens.
- Module rapports terrain avec types de rapports, photos, fichiers, anomalies, recommandations et signature.
- Module commercial avec devis, statuts, aperçu et PDF.
- Module comptabilité avec factures, statuts, paiement, solde et PDF.
- Module atelier SCR avec réception, diagnostic, photos/fichiers, workflow, pièces utilisées et export PDF.
- Centre d'actions et tâches workflow.
- Tableau de bord de pilotage.
- Début de gestion équipements / EAIE.
- Module pièces détachées et fournisseurs en base.
- Documents de production Hetzner déjà présents dans `docs/`.

### Partiellement fonctionnel

- SCR QR existe, mais n'est pas encore relié durablement à la base centrale.
- Import Excel Moov existe côté SCR QR, mais la consolidation serveur doit être faite.
- La logique `Extincteurs -> Équipements` est amorcée mais doit devenir le modèle central unique.
- Les workflows existent, mais doivent être normalisés autour du cycle V1.
- Les fichiers et photos fonctionnent dans certains modules, mais leur stockage doit être clarifié et sauvegardé proprement.
- PostgreSQL est prévu dans la documentation, mais l'application locale analysée utilise encore SQLite.
- Le portail client est à considérer comme partiel ou à développer.
- Le mode Android/offline n'est pas encore une vraie application mobile synchronisée.

## Écarts principaux avec le cahier des charges

### 1. Protection des 120 sites Moov

Le cahier demande explicitement la vérification et la protection des 120 sites Moov avant migration.

Écart constaté : la base centrale ne contient pas les 120 sites. Il faut donc :

- exporter ou lire les données SCR QR actuellement dans le navigateur ;
- comparer avec le fichier Excel source ;
- importer proprement les sites dans la base centrale ;
- produire un contrôle avant/après.

### 2. Source de données unique

Le cahier demande une chaîne unique :

Client -> Site -> Équipement -> QR Code -> Intervention -> Rapport -> Anomalie -> Action corrective

Écart constaté : SCR Gestion et SCR QR sont encore séparés dans leur persistance.

Priorité : créer une source de données centrale pour clients, sites, équipements, QR Codes et interventions.

### 3. Module Équipements

Le cahier impose que le module ne soit plus limité aux extincteurs.

État actuel : la base a une table `equipment_assets`, mais le modèle doit être enrichi :

- rattachement par `clientId` et `siteId`, pas seulement par noms texte ;
- type d'équipement configurable ;
- champs spécifiques par famille ;
- QR Code stable ;
- photos ;
- historique complet.

### 4. QR Codes

Le cahier demande que chaque QR Code pointe vers un identifiant permanent.

État actuel : la logique QR existe dans SCR QR, mais doit être consolidée côté serveur pour éviter les doublons et garantir la conservation des anciens QR.

### 5. Interventions et rapports

Le module rapports existe, mais la V1 demande un cycle complet :

intervention planifiée -> affectation technicien -> contrôle terrain -> anomalie -> validation QHSE -> rapport PDF -> historique équipement.

Écart : le lien fort avec équipements, QR et validation QHSE doit être renforcé.

### 6. Portail client

Le cahier place le portail client en V1 avec séparation stricte des données.

État actuel : il faut considérer ce point comme non finalisé. Il ne doit pas être ouvert en production sans tests d'isolation client.

### 7. Sauvegarde des photos et fichiers

Le cahier demande une architecture claire pour photos et documents.

État actuel : les pièces jointes existent, mais il faut documenter :

- où elles sont stockées ;
- comment elles sont sauvegardées ;
- comment elles seront migrées vers PostgreSQL / stockage fichier ;
- comment elles seront restaurées.

## V1 opérationnelle recommandée

La V1 doit se concentrer sur le scénario central :

Créer ou sélectionner un client -> sélectionner un site -> créer ou importer un équipement -> générer/utiliser le QR Code -> créer une intervention -> affecter un technicien -> contrôle terrain -> photos/anomalies -> validation -> rapport PDF -> mise à jour du dossier de vie.

### Lot 0 - Sécurisation immédiate

- Sauvegarde locale et production.
- Vérification restauration.
- Export des données SCR QR `localStorage`.
- Protection des 120 sites Moov.
- Inventaire des comptes utilisateurs et suppression des comptes de démonstration avant production réelle.

### Lot 1 - Données centrales

- Consolider clients, sites et équipements dans SQLite.
- Importer les sites Moov côté serveur.
- Ajouter un rapport d'import avec doublons, erreurs et lignes acceptées.
- Utiliser des identifiants stables : `clientId`, `siteId`, `equipmentId`.

### Lot 2 - Équipements et QR

- Finaliser le module Équipements.
- Gérer Extincteurs, RIA, Hydrants et Autres en V1.
- Générer et réimprimer les QR Codes depuis la base centrale.
- Garantir que les QR existants restent valides.

### Lot 3 - Interventions terrain

- Créer l'intervention depuis client/site/équipement.
- Affecter un technicien.
- Afficher uniquement les missions du technicien.
- Permettre scan QR et recherche manuelle.
- Ajouter photos, anomalies, pièces utilisées et observations.

### Lot 4 - Validation et rapports

- Ajouter validation QHSE / responsable technique.
- Générer un rapport professionnel à partir des données réelles.
- Publier le rapport au client uniquement après validation.
- Mettre à jour l'historique de l'équipement.

### Lot 5 - ERP prioritaire

- Conserver devis et factures existants.
- Relier anomalies validées à une opportunité ou un devis.
- Relier devis accepté à intervention corrective.
- Garder la facturation plus avancée en V2 sauf besoin opérationnel immédiat.

## À reporter en V2 / V3

Ces éléments sont importants, mais ne doivent pas bloquer la V1 :

- application Android native complète ;
- mode hors ligne avancé ;
- portail client complet multisites ;
- facturation avancée et achats fournisseurs complets ;
- stocks multi-dépôts ;
- atelier complet avec statistiques ;
- QHSE automatisé complet ;
- EAIE avancé ;
- RSE / RH ;
- site institutionnel complet ;
- intégrations mail, fichiers, API publiques ;
- migration complète PostgreSQL si elle retarde la stabilisation V1.

## Décisions techniques à valider

1. Confirmer si les 120 sites Moov visibles dans SCR QR sont actuellement dans le navigateur local du poste.
2. Valider que la base centrale devient la source officielle pour clients, sites, équipements et QR Codes.
3. Décider si la V1 reste en SQLite stabilisé ou si la migration PostgreSQL doit être faite avant la V1. Recommandation : stabiliser le modèle de données d'abord, migrer ensuite.
4. Valider le format définitif des codes : client, site, équipement, intervention, rapport, devis, facture.
5. Valider les rôles V1 : Direction, Commercial, Comptable, Responsable QHSE/Technique, Technicien, Client.
6. Définir le stockage long terme des photos et documents : dossier serveur sauvegardé, puis éventuellement stockage dédié.
7. Valider si le portail client doit être inclus dans la première mise en production ou activé après le cycle terrain interne.

## Prochaine étape recommandée

L'étape suivante doit être un **sprint de sécurisation des données et consolidation SCR QR** :

1. Exporter les données SCR QR du navigateur.
2. Comparer les sites Moov exportés avec le fichier Excel.
3. Créer les routes API serveur pour clients, sites, équipements et QR.
4. Importer les 120 sites Moov dans SQLite avec rapport d'import.
5. Vérifier : nombre avant, nombre après, doublons, GPS, tournées.
6. Adapter SCR QR pour lire/écrire via l'API au lieu de dépendre uniquement de `localStorage`.

Cette étape doit être faite avant toute migration structurelle majeure.
