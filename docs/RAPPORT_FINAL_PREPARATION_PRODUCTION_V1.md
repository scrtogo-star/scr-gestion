# Rapport final - Preparation production V1

Date: 2026-07-19

## 1. Termine et teste

### Donnees et sauvegardes

- Sauvegarde initiale creee avant le lot production: `backups/20260719-181338-pre-v1-production-readiness-tools`.
- Sauvegarde de controle creee et restauree: `backups/20260719-181611-production-readiness-check`.
- Controle SQLite valide: `PRAGMA integrity_check = ok`.
- Donnees Moov conservees:
  - sites Moov: 120;
  - equipements Moov: 120;
  - donnees temporaires de test restantes: 0.

### Parcours V1

Recette automatique validee:

- Clients;
- Sites;
- Equipements;
- recherche QR;
- planning;
- intervention terrain;
- rapport;
- apercu rapport;
- validation Direction;
- mise a jour historique equipement;
- cloture automatique du planning.

### Photos, fichiers et apercus PDF

Recette media/PDF validee:

- photos terrain;
- fichiers images dans resume, anomalies et recommandations;
- photo d'anomalie structuree;
- photo d'equipement;
- galerie dans l'apercu imprimable;
- format A4 portrait;
- impression apres chargement des images.

### Droits et acces par role

Audit automatique valide:

- Technicien: aucun acces aux devis, factures, fournisseurs, depenses, module commercial, utilisateurs.
- Commercial: acces devis et suivi commercial; pas d'acces factures, fournisseurs, depenses, utilisateurs.
- Comptabilite: acces devis, factures, fournisseurs, depenses et dossiers; pas d'acces planning ni utilisateurs.
- Direction: acces complet aux routes V1 testees.

## 2. Pret pour production

Les elements suivants sont prets pour une premiere utilisation pilote:

- base locale stabilisee avec sauvegarde restaurable;
- import Moov conserve;
- parcours Clients -> Sites -> Equipements -> QR operationnel;
- generation et validation des rapports terrain;
- photos/fichiers visibles dans les apercus imprimables;
- roles critiques controles automatiquement;
- scripts de recette disponibles pour verifier rapidement une version avant livraison;
- documentation de recette et de preparation production disponible dans `docs/`.

La V1 peut maintenant passer en test reel SCR, a condition de ne pas encore remplacer les operations quotidiennes sans phase pilote courte.

## 3. Tests a realiser par SCR

Tests terrain recommandes:

- connexion reelle sur telephone Android;
- creation d'un rapport avec photos prises depuis le telephone;
- ajout d'un fichier PDF ou image depuis le telephone;
- signature client sur ecran tactile;
- controle GPS depuis le terrain;
- impression/enregistrement PDF depuis Chrome ou Edge;
- ouverture du PDF sur ordinateur et telephone;
- scan QR d'un equipement Moov reel;
- verification de la lisibilite du rapport client imprime.

Tests metier recommandes:

- technicien: verifier qu'il ne voit aucun prix, devis, facture, marge ou paiement;
- commercial: creer un devis brouillon et verifier le flux de validation;
- comptabilite: verifier facture, paiement, impaye et recu;
- direction: valider rapport, devis et facture;
- atelier: enregistrer une reception avec photos/fichiers et generer le dossier atelier.

## 4. Informations ou actions requises de SCR

Avant production definitive, SCR doit fournir ou valider:

- liste definitive des utilisateurs, emails et roles;
- mot de passe initial ou procedure de reinitialisation pour chaque utilisateur;
- validation des droits par profil reel;
- decision de date de lancement pilote;
- plage de gel des donnees si migration serveur ou PostgreSQL;
- confirmation du domaine officiel et du HTTPS;
- compte email SMTP officiel pour envoi automatique des rapports, devis et factures;
- test reel sur telephone Android et au moins un ordinateur de bureau;
- validation finale du modele PDF rapport, devis et facture avec un vrai client SCR.

## 5. Elements reportes en V2/V3

Elements a traiter apres stabilisation V1:

- migration complete SQLite -> PostgreSQL en production definitive;
- mode mobile avance/PWA avec fonctionnement hors ligne;
- portail client;
- signature electronique avancee;
- export comptable complet;
- automatisation email SMTP complete avec suivi des envois;
- stocks avances, achats fournisseurs et inventaires;
- tableaux de bord BI avances;
- modules RH, RSE et SMI avances;
- workflow complet site institutionnel, API publique et espace fichiers dedie.

## Recommandation

La V1 est techniquement prete pour une phase pilote SCR. La prochaine etape doit etre une recette utilisateur courte avec de vraies donnees terrain, un telephone Android, un commercial, un comptable et un responsable Direction.
