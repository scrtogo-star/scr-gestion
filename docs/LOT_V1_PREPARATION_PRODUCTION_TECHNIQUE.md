# Lot V1 - Preparation technique production

Date: 2026-07-19

## Objectif

Finaliser les controles techniques realisables sans intervention SCR avant tests en conditions reelles:

- photos, fichiers et apercus imprimables/PDF des rapports terrain;
- droits d'acces par role;
- sauvegarde/restauration des donnees V1;
- protection des donnees Moov deja importees;
- controle de non-regression du parcours V1.

## Sauvegarde de depart

Sauvegarde avant intervention:

- `backups/20260719-181338-pre-v1-production-readiness-tools`

Sauvegarde de controle restauree:

- `backups/20260719-181611-production-readiness-check`
- manifeste: `backups/20260719-181611-production-readiness-check/manifest.json`
- resultat: restaurable = `true`

Tables controlees dans la sauvegarde restauree:

- `app_settings`: 1
- `catalog_items`: 10
- `clients`: 2
- `client_sites`: 121
- `dossier_events`: 6
- `equipment_assets`: 125
- `environmental_aspects`: 0
- `expenses`: 0
- `opportunities`: 6
- `planning_items`: 2
- `reports`: 1
- `quotes`: 1
- `spare_parts`: 6
- `suppliers`: 0
- `invoices`: 3
- `workflow_tasks`: 1
- `workshop_items`: 2
- `users`: 5

## Travaux realises

### Rapports, photos, fichiers et PDF

- Amelioration de la galerie du rapport client pour inclure:
  - photos terrain generales;
  - fichiers image du resume;
  - fichiers image des anomalies;
  - fichiers image des recommandations;
  - photos des equipements controles;
  - photos des anomalies structurees.
- Augmentation de la capacite de galerie imprimee jusqu'a 36 images.
- Protection de la mise en page A4:
  - images conservees en proportions avec `object-fit: contain`;
  - cartes, figures et tableaux proteges contre les coupures de page;
  - impression declenchee seulement apres chargement des images.

### Audit des permissions

Ajout du script:

- `scripts/audit_v1_permissions.py`

Resultat de l'audit:

- technicien: acces rapports, planning, equipements et atelier; refus devis, factures, fournisseurs, depenses, commercial, utilisateurs;
- commercial: acces devis/commercial et dossiers; refus factures, fournisseurs, depenses, utilisateurs;
- comptabilite: acces devis, factures, fournisseurs, depenses et dossiers; refus planning, commercial, utilisateurs;
- direction: acces complet aux routes testees.

### Sauvegarde/restauration

Renforcement du script:

- `scripts/backup_v1_data.py`

Le controle de restauration couvre maintenant les tables operationnelles V1, notamment planning, actions, dossiers, pieces detachees, fournisseurs, depenses et EAIE.

### Recettes automatisees

Script existant relance:

- `scripts/recette_v1_e2e.py`

Resultat:

- client cree;
- site cree;
- equipement cree;
- lookup QR valide;
- rapport cree;
- historique equipement mis a jour;
- rapport soumis;
- apercu rapport disponible;
- contenu rapport verifie;
- rapport valide;
- planning realise automatiquement;
- tache de validation cloturee.

Nouveau script ajoute:

- `scripts/recette_v1_media_pdf.py`

Resultat:

- rapport temporaire avec photos cree;
- pieces jointes image resume/anomalies/recommandations reprises;
- photo anomalie structuree reprise;
- photo equipement reprise;
- apercu imprimable A4 disponible;
- impression attend le chargement des images.

## Controle donnees apres tests

Etat apres execution des recettes:

- integrite SQLite: `ok`
- clients: 2
- sites: 121
- equipements: 125
- rapports: 1
- planning: 2
- utilisateurs: 5
- taches workflow: 1
- evenements dossier: 6
- sites Moov: 120
- equipements Moov: 120
- donnees temporaires de test: 0

## Conclusion

Le lot technique de preparation production V1 est valide cote application locale. Les donnees Moov sont conservees, les sauvegardes sont restaurables, les roles critiques sont controles et les rapports avec photos/fichiers disposent d'une recette automatique dediee.
