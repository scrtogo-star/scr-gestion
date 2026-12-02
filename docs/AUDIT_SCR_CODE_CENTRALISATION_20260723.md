# Audit SCR Code / SCR Gestion - Centralisation sans doublon

Date : 23/07/2026

## Objectif

Faire de SCR Code un module terrain/QR de SCR Gestion, avec une seule authentification, une seule base centrale et aucune duplication durable des clients, sites, equipements, QR, interventions, rapports et utilisateurs.

## Etat actuel constate

### Utilisateurs

- SCR Gestion possede deja la source centrale : table `users`, table `user_roles`, API `/api/users`, session via `/api/login`.
- SCR Code contient encore une gestion autonome historique :
  - menu `Utilisateurs` dans `public/scr-code/index.html`;
  - stockage navigateur `scr-qr-users-v1`;
  - fonctions `saveUser`, `deleteUser`, `openUserDialog`.
- Conclusion : doublon reel a supprimer progressivement. L'administration des utilisateurs doit rester uniquement dans SCR Gestion.

### Clients

- SCR Gestion possede la table centrale `clients` et l'API `/api/clients`.
- SCR Code utilise deja `/api/scr-qr/bootstrap` et `/api/clients`, mais conserve aussi `scr-qr-clients-v1` en `localStorage`.
- Conclusion : partiellement centralise. Il faut garder le cache local uniquement comme cache temporaire non source de verite, ou le supprimer en mode production.

### Sites

- SCR Gestion possede la table centrale `client_sites` et l'API `/api/sites`.
- SCR Code utilise deja `/api/sites`, mais conserve aussi `scr-qr-sites-v1` en `localStorage`.
- Conclusion : partiellement centralise. Meme correction que pour les clients.

### Equipements / QR

- SCR Gestion possede la table centrale `equipment_assets` et l'API `/api/equipment-assets`.
- SCR Code cree et modifie deja des equipements via l'API centrale quand l'application est servie en HTTP/HTTPS.
- SCR Code conserve encore `scr-qr-assets-v1` en `localStorage` et peut fonctionner en mode autonome si l'API n'est pas disponible.
- Conclusion : la base centrale existe, mais il reste un risque de double source si l'utilisateur travaille depuis `file://` ou hors session.

### Interventions / rapports / anomalies

- SCR Gestion possede les rapports terrain via `/api/reports`.
- SCR Code enregistre aujourd'hui une intervention principalement comme mise a jour de l'historique de l'equipement via `/api/equipment-assets/:id`.
- Les interventions SCR Code ne creent pas encore toujours un rapport central complet dans SCR Gestion.
- Conclusion : point prioritaire V1. Les controles QR doivent creer une intervention/rapport central rattache a client, site, equipement et technicien.

### Documents / photos

- SCR Code utilise deja `/api/files` pour envoyer des photos lorsque l'API centrale est disponible.
- Il reste des cas avec base64/localStorage lorsque l'application fonctionne en mode autonome.
- Conclusion : acceptable comme mode secours, mais a verrouiller en production.

## Migration recommandee sans perte

1. Verrouiller SCR Code en mode module connecté.
   - Si l'utilisateur n'est pas connecté a SCR Gestion, afficher "Connectez-vous a SCR Gestion".
   - Ne plus charger les donnees demo/localStorage en production HTTPS.

2. Retirer le menu `Utilisateurs` de SCR Code.
   - Ne pas supprimer les donnees navigateur automatiquement.
   - Ajouter un message : "Les utilisateurs sont geres dans SCR Gestion > Utilisateurs".

3. Transformer `localStorage` en cache technique.
   - Clients, sites, equipements : lecture depuis `/api/scr-qr/bootstrap`.
   - Creation/modification : uniquement via APIs centrales.
   - Cache local : lecture seule, effacable, non considere comme source officielle.

4. Creer une API centrale pour les controles QR terrain.
   - Exemple : `POST /api/scr-qr/interventions`.
   - Elle devra creer ou mettre a jour :
     - rapport/intervention central;
     - historique equipement;
     - anomalies;
     - photos/fichiers;
     - prochaine maintenance.

5. Migrer les anciens enregistrements locaux seulement si l'utilisateur les exporte explicitement.
   - Les donnees `localStorage` sont dans le navigateur de chaque poste.
   - Il faut prevoir un bouton "Verifier les donnees locales a migrer" avant toute suppression.

## Decision technique proposee

SCR Code doit rester un dossier/interface specialisee (`/scr-code/`), mais il ne doit plus posseder de referentiels autonomes.

Source de verite cible :

- utilisateurs : `users`, `user_roles`;
- clients : `clients`;
- sites : `client_sites`;
- equipements/QR : `equipment_assets`;
- rapports/interventions : `reports` + historique equipement;
- fichiers/photos : `/api/files` + liens en base.

## Prochaine etape proposee

Lot 1 non destructif :

- masquer le menu Utilisateurs dans SCR Code;
- bloquer SCR Code si l'utilisateur n'est pas connecte;
- afficher le nom/role de l'utilisateur central;
- supprimer les boutons de reset demo en production;
- forcer Clients/Sites/Equipements a venir de `/api/scr-qr/bootstrap`;
- ne pas supprimer les donnees `localStorage`, seulement les ignorer en production.

Lot 2 :

- creer `POST /api/scr-qr/interventions`;
- faire que le formulaire intervention SCR Code cree un rapport/intervention central;
- rattacher automatiquement photos, anomalie, signature, GPS et historique equipement.

