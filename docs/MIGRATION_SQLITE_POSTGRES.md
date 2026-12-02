# Preparation Migration SQLite vers PostgreSQL

## Etat actuel

L'application SCR utilise actuellement SQLite dans le volume Docker `scr_app_data`.
PostgreSQL est deja installe, demarre, sauvegarde et pret dans le compose de production.

## Objectif

Migrer progressivement vers PostgreSQL pour obtenir :

- meilleure robustesse multi-utilisateurs ;
- sauvegardes et restaurations plus professionnelles ;
- evolution plus simple vers API, fichiers, reporting et plusieurs modules ERP ;
- meilleure compatibilite avec une future architecture multi-services.

## Strategie recommandee

1. Stabiliser la version actuelle en SQLite.
2. Ajouter une couche d'acces aux donnees dans l'application.
3. Remplacer les appels directs `sqlite3` par des fonctions repository.
4. Creer les migrations PostgreSQL versionnees.
5. Ecrire un export SQLite -> JSON.
6. Ecrire un import JSON -> PostgreSQL.
7. Tester la migration sur une copie de production.
8. Basculer l'application vers PostgreSQL uniquement apres validation.

## Tables a migrer

- users
- reports
- clients
- client_sites
- equipment_assets
- workshop_items
- quotes
- invoices
- opportunities
- expenses
- suppliers
- spare_parts
- catalog_items
- workflow_tasks
- dossier_events
- environmental_aspects
- planning_items
- app_settings

## Regle importante

Ne pas migrer directement en production sans test de restauration.
La base SQLite doit rester sauvegardee avant, pendant et apres la migration.

## Commandes utiles

Sauvegarde avant test :

```bash
cd /opt/scr-gestion
sudo BACKUP_DIR=/backups/sqlite ./deploy/scripts/backup-sqlite.sh
sudo BACKUP_DIR=/backups/postgres ./deploy/scripts/backup-postgres.sh
```

Verifier PostgreSQL :

```bash
cd /opt/scr-gestion
sudo docker compose -f docker-compose.prod.yml --env-file .env exec postgres pg_isready -U scr_user -d scr_gestion
```

## Prochaine etape technique

Creer une branche de developpement dediee :

```bash
codex/postgres-migration
```

Puis refactoriser l'application pour isoler toutes les requetes base de donnees.
