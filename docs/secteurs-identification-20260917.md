# Secteurs et identification client

Publie sur app.scrtogo.com le 17 septembre 2026. Aucun equipement reel renomme.

## Utilisation

Correction demandee : reutiliser le champ existant `zone`, affiche comme Zone / Secteur. L'interface de gestion separee des secteurs est retiree. Les valeurs existantes sont conservees et proposees pour le site choisi.

Equipements > fiche > Corriger l'identification : choisir un site du client, renseigner la zone existante, le numero client et verifier la composition du code. Secteur 1 propose S1 ; les autres noms ont un code court explicite a confirmer. Le numero est complete a trois chiffres au minimum. Le code propose est confirme avant enregistrement.

## Conservation

- Aucune liste distincte de secteurs ni migration necessaire des zones. La colonne experimentale locale `client_sites.sectors` n'est plus utilisee et n'est pas supprimee.
- Metadonnees d'identification dans `equipment_assets.technicalData` ; aucune seconde base d'equipements.
- Meme ID, photos, historique et QR URL. Anciens codes reserves et reconnus par la recherche serveur et SCR Code.
- Rapports anterieurs non reecrits ; references historiques accessibles par ID et anciens codes.
- Correction reservee a Direction/admin ; aucun choix automatique sur les donnees reelles.
- Modifier le libelle Zone / Secteur seul ne renumerote pas automatiquement les equipements.
- Les anciens QR sont couverts en ligne. La recherche hors connexion Terrain n'a pas ete modifiee et doit faire l'objet d'une verification distincte avant de promettre la meme compatibilite hors ligne.

## Verification

Tests `test-site-sectors.cjs` : migration SQLite, persistance, alias reserves, isolation client/site, numeros en double, role, corrections successives et conservation des photos/historique. Tests navigateur isoles `test-site-sectors-browser.cjs` : secteurs du site, code propose et enregistrement explicite. Tests de consolidation existants passes.

Sauvegarde locale avant migration : `/tmp/scr-before-site-sectors.sqlite`.
Le quick_check local signale des valeurs NULL de catalog_items.taxRate : anomalie deja presente dans cette sauvegarde AVANT la modification, non corrigee dans ce chantier. La base locale n'a pas ete transferee.

## Publication

Sauvegarde complete verifiee : `/opt/scr-app/backups/zone-secteur-20260917-124200` (495 Mo). Integrite SQLite et sommes SHA256 valides ; archives et dump PostgreSQL lisibles.

Fichiers publies : server.js, public/app.js, public/index.html, public/scr-code/app.js, public/scr-code/index.html, scripts/test-site-sectors.cjs. Service app seul reconstruit ; aucun volume supprime, aucune base remplacee. Les modifications Terrain sans rapport avec ce chantier sont exclues.

Apres publication : tests isoles passes dans le conteneur, quick_check production = ok, 1275 equipements presents, version HTTPS 20260917-zone-secteur servie et journaux de demarrage sans erreur. Aucun test d'ecriture sur un equipement client reel.
