# Validation globale des interventions

## Fonctionnement

Dans Rapports, la Direction choisit le client, le site, le type, les dates et
le nom de campagne. Les controles inclus sont visibles et peuvent etre
decoches avant preparation du rapport principal. Les sources sont conservees.

Le principal est un brouillon controlable puis validable en une seule action
par la Direction. Les statuts individuels ne sont pas artificiellement passes
a Valide. Les sources rattachees sortent de la file principale et restent
accessibles dans Controles rattaches et depuis le principal. La validation
globale ferme en une seule requete les anciennes taches de validation source.

Les relations sont conservees dans les metadonnees JSON existantes ; aucun
modele Client, Site, Equipement ou Intervention n'est recree. La creation et
le rattachement sont atomiques. Une signature individuelle n'est jamais
reutilisee comme signature de l'ensemble de la campagne.

## Protections

- Selection explicite, campagne nommee ; meme client, site et type.
- Refus des sources deja rattachees et des interventions planifiees differentes.
- Refus des references d'equipement dupliquees dans la selection.
- Limite explicite de 5000 sources, sans troncature silencieuse a 300.
- Toutes les lignes et anomalies conservees dans le registre principal.
- Lecture du registre sans blobs photo. Jusqu'a 60 photos de moins de 1 Mio
  sont reprises, anomalies prioritaires ; toutes les preuves originales
  restent dans les controles sources. Pas de suppression de medias.
- Publication portail reservee aux rapports valides non rattaches a un principal.
- Metadonnees de rattachement reservees au serveur.

## Verifications et deploiement

Tests serveur : 1200 controles conserves, autorisations, melanges refuses,
doublons, conservation des statuts, rollback SQLite et lecture allegee reelle
dans une base temporaire. Tests navigateur : filtres stables sur 600 rapports,
selection et exclusion des controles, acces aux sources, recherche et PDF.

Sauvegarde verifiee :
`/opt/scr-app/backups/intervention-validation-20260917-103002`.
Publication : server.js, public/app.js, public/index.html et test serveur.
Seule l'application Docker a ete reconstruite ; aucun volume supprime.
Les tests serveur ont aussi passe dans le conteneur de production.

Aucun regroupement ni validation des donnees reelles n'a ete effectue.
Les anciennes consolidations ne sont pas rattachees retroactivement.
La saisie Terrain reste distincte : cette livraison organise la preparation
et la validation du rapport principal apres les controles, sans automatiser
le regroupement pendant la saisie sur chantier.
