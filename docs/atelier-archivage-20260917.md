# Atelier SCR - intervention du 17 septembre 2026

Demande finale : retirer les saisies Atelier erronees pour reprendre les receptions proprement. Aucun rapprochement automatique effectue.

## Production

- Serveur : 178.104.43.62, application /opt/scr-app.
- Sauvegarde complete verifiee : /opt/scr-app/backups/workshop-correction-20260917-091104.
- Copie SQLite immediatement avant archivage : before-archive.sqlite, dans ce dossier.
- Compte rendu des modifications : archive-result.json, dans ce dossier.
- Archives : SQLite, fichiers du volume applicatif, sources et configuration, dump PostgreSQL.
- Application uniquement reconstruite ; volumes Docker, PostgreSQL et Nginx conserves.

## Resultat

- Lots AT-2026-001 a AT-2026-005 archives (archived=1).
- Sept fiches creees par ces receptions archivees (active=0), sans suppression.
- Codes concernes : RAS, EXT---PAT---SIT---007, EXT---PAT---SIT---001, EXT---PAT---SIT---002, EXT---BBLOME---CLOG---017, EXT---BBLOME---DIR---001, EXT---BBLOME---CLOG---018.
- Les lignes atelier, les photos et les historiques restent conserves.
- Les deux decharges signees restent conservees.
- Les creations atelier sont reservees aux roles Direction, Admin et Super Admin, dans l'interface et dans les deux API de creation.
- Les lots archives sont exclus de l'Atelier actif et des recherches de reception en cours ; les modifications de lots archives sont refusees.

## Verification

Simulation puis archivage testes sur une copie isolee. Reexecution du script : already_applied.
Comparaison de la production avec la copie immediate : zero modification des autres equipements, zero rapport modifie ou perdu, zero changement des clients, sites et decharges signees.
527 rapports conserves ; 5 lots archives ; 0 lot actif ; 7 fiches erronees archivees.
Integrite SQLite : ok. HTTPS : 200. Aucune erreur dans les logs applicatifs controles.
Les trois fichiers deployes correspondent aux empreintes locales.

## Reversibilite

Script cible : scripts/archive-workshop-errors-20260917.py ; simulation par defaut, --apply necessaire pour ecrire.
Marqueur historique : archive-workshop-errors-20260917.
Une restauration selective peut reactiver ces cinq lots et sept fiches apres verification des receptions creees depuis. Ne pas restaurer toute la base en ecrasant les nouvelles donnees.
