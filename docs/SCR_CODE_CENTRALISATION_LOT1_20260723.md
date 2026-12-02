# SCR Code - Centralisation lot 1

Date : 2026-07-23

## Objectif

Faire de SCR Code un module terrain de SCR Gestion, sans deuxieme gestion d'utilisateurs ni base parallele pour les donnees maitres.

## Realise

- Retrait de l'entree `Utilisateurs` du menu SCR Code.
- Suppression de l'acces interface a la creation, modification et suppression d'utilisateurs SCR Code.
- Affichage de l'utilisateur de session SCR Gestion dans SCR Code via `/api/scr-qr/bootstrap`.
- Conservation du bouton `Retour a SCR Gestion`.
- Clients, sites et equipements charges depuis `/api/scr-qr/bootstrap`.
- Blocage des sauvegardes navigateur pour les donnees maitres en mode connecte : clients, sites, equipements, utilisateurs.
- Blocage de la validation d'import local en mode connecte afin d'eviter des fiches uniquement dans le navigateur.
- Ajout de `/api/scr-qr/interventions` pour transformer une intervention SCR Code en rapport central.

## Flux centralise

SCR Code enregistre maintenant une intervention terrain comme un rapport dans la table centrale `reports`.

Le rapport cree :

- reference le client et le site de l'equipement ;
- reference l'equipement controle ;
- met a jour l'historique de l'equipement ;
- alimente les regles de workflow existantes ;
- cree une tache de validation pour la Direction ;
- peut alimenter les actions commerciales si une anomalie ou une recommandation existe.

## Donnees conservees

Aucune suppression de donnees n'a ete effectuee.

Verification locale apres restauration du test :

- Clients : 3
- Sites : 122
- Equipements : 128
- Compte temporaire de test : supprime par restauration de la sauvegarde locale

## Tables encore separees ou a traiter ensuite

- Les anciennes fonctions JavaScript d'administration utilisateurs SCR Code restent dans le fichier mais ne sont plus exposees. Elles pourront etre supprimees apres validation terrain.
- L'import Excel centralise doit recevoir un endpoint dedie avant de permettre la validation en production.
- Les anciennes donnees `localStorage` dans les navigateurs utilisateurs ne sont pas supprimees automatiquement. Elles sont neutralisees comme source de verite en mode connecte.
- Les vues `Rapports`, `Anomalies`, `Validations` et `Documents` de SCR Code doivent etre progressivement reliees aux endpoints centraux au lieu de certains rendus locaux.

## Test realise

Test local isole :

1. Creation temporaire d'un utilisateur technicien local.
2. Connexion via `/api/login`.
3. Appel `/api/scr-qr/bootstrap`.
4. Verification : 3 clients, 122 sites, 128 equipements, 120 equipements Moov.
5. Creation d'une intervention SCR Code sur `EXT-MOOV-ADAN-001`.
6. Verification du rapport central cree : `Soumis validation`, type `maintenance`, client `Moov Africa Togo`, site `ADANKA`.
7. Restauration de la base locale depuis sauvegarde.

## Prochaine etape recommandee

Lot 2 : centraliser les vues SCR Code `Rapports`, `Anomalies`, `Validations`, `Documents` et creer l'endpoint d'import Excel centralise avec controle anti-doublon.
