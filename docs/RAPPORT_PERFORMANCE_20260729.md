# Rapport d'audit performance SCR Gestion - 2026-07-29

## Objectif

Conserver une plateforme rapide et fluide avant l'ajout massif de photos, logos, formations, clients, sites, equipements, rapports et documents.

Perimetre audite :

- SCR Gestion : `https://app.scrtogo.com/`
- SCR Terrain
- SCR Code
- Portail Client
- Site public SCR en preparation
- Serveur applicatif, Nginx, Docker et base SQLite de production

Regle respectee : aucune donnee metier n'a ete supprimee ou modifiee pendant l'audit.

## Constats principaux

- L'image de connexion SCR Gestion pesait environ 1,6 Mo.
- L'image principale du site public pesait environ 1,6 Mo.
- Le bouclier SCR affiche dans les interfaces pesait environ 751 Ko.
- Les logos clients du site public pesaient environ 15 Mo au total.
- Le module de graphiques Recharts etait charge au demarrage de SCR Gestion alors qu'il n'est utile que sur le tableau de bord.
- Apres connexion, `loadApp()` charge encore beaucoup de donnees globales en serie : rapports, clients, sites, equipements, formation, atelier, pieces, taches, devis, factures, roles, utilisateurs, etc.
- Les endpoints `/api/clients`, `/api/sites` et `/api/equipment-assets` retournent encore des listes completes.
- La liste des equipements utilisait un scan de table avant ajout d'index compose.
- La base de production est encore legere, donc la lenteur ressentie vient surtout du frontend et des medias, pas encore du volume SQL.

## Mesures production

Chargement initial de `https://app.scrtogo.com/` :

- HTTP : 200
- TTFB : environ 0,36 s
- Temps total HTML : environ 0,36 s
- Taille HTML : 904 octets

Fichiers initiaux principaux apres optimisation :

- `app.js` : environ 517 Ko non compresse, environ 115 Ko via gzip
- `styles.css` : environ 94 Ko non compresse, environ 15 Ko via gzip
- `login-hero-scr.webp` : environ 37 Ko
- `scr-shield-logo.webp` : environ 13 Ko
- `dashboard-charts.js` : environ 576 Ko, charge uniquement a la demande

Etat donnees production au moment de l'audit :

- Clients : 2
- Sites : 2
- Equipements : 137
- Rapports : 8
- Planning : 1
- Atelier : 0 ordre actif
- Devis : 0
- Factures : 0
- Fichiers uploades : 4
- Progressions formation : 4

Integrite base :

- `PRAGMA integrity_check` : `ok`

Poids serveur :

- `/app/data` : environ 29 Mo
- `/app/public` : environ 9,5 Mo

## Optimisations realisees

- Creation de versions WebP optimisees des principales images.
- Remplacement des images lourdes par des versions WebP avec fallback PNG sur le site public.
- Utilisation de WebP pour le bouclier SCR dans SCR Gestion, SCR Code, SCR Terrain et Portail Client.
- Conservation des icones PWA en PNG leger pour la compatibilite iPhone/Android.
- Chargement differe du module `dashboard-charts.js`.
- Retrait de `dashboard-charts.js` du chargement initial de `public/index.html`.
- Ajout du type MIME `image/webp` dans le serveur applicatif.
- Mise a jour des versions de cache des fichiers CSS/JS modifies.
- Mise a jour du cache PWA SCR Terrain de `scr-terrain-shell-v8` vers `scr-terrain-shell-v9`.
- Activation gzip dans Nginx pour HTML, CSS, JavaScript, JSON, XML et SVG.
- Ajout d'index de performance non destructifs :
  - `idx_clients_active_name`
  - `idx_sites_active_client_name`
  - `idx_equipment_active_listing`
  - `idx_equipment_client_site_active`
  - `idx_planning_status_date`
  - `idx_reports_status_created`

## Resultat SQL

Avant index compose, la liste equipements utilisait :

- scan de `equipment_assets`
- tri temporaire

Apres index compose, le plan utilise :

- `SEARCH a USING INDEX idx_equipment_active_listing (active=?)`

Cela prepare mieux la montee en volume lorsque SCR aura plusieurs milliers d'equipements.

## Mesures apres optimisation

- Image connexion : environ 1,6 Mo vers 37 Ko.
- Image hero site public : environ 1,6 Mo vers 37 Ko.
- Bouclier SCR : environ 751 Ko vers 13 Ko.
- Logos clients site public : environ 15 Mo vers 224 Ko.
- Module graphiques : environ 590 Ko retires du chargement initial.
- Compression gzip active sur `app.js` et `styles.css`.

## Optimisation complementaire - chargement progressif des modules

Une deuxieme optimisation a ete ajoutee pour eviter que SCR Gestion ne charge toutes les donnees applicatives des l'ouverture.

Avant :

- `loadApp()` recuperait de nombreuses donnees globales des la connexion.
- Les donnees RH, comptabilite, fournisseurs, depenses, pieces detachees, badges, QHSE et acces portail pouvaient etre chargees alors que l'utilisateur n'ouvrait pas ces modules.
- Plusieurs appels API etaient executes en serie, ce qui augmentait le temps ressenti apres connexion.

Apres :

- Le chargement initial se limite au socle utile : rapports, clients, sites, equipements, progression formation, atelier, taches, planning.
- Les appels du socle sont lances en parallele.
- Comptabilite, RH, QHSE, badges, fournisseurs, depenses, pieces detachees, catalogue, acces portail client et donnees avancees sont charges uniquement quand le module concerne est ouvert.
- Une vue affiche maintenant un etat de chargement discret si ses donnees ne sont pas encore disponibles.
- La fiche Clients/Sites conserve les donnees financieres utiles pour la Direction, mais les charge seulement a l'ouverture de la page.
- La version de cache frontend est passee a `20260729-performance-2`.

Optimisation suivante appliquee :

- Clients, Sites et Progression formation ne sont plus charges au demarrage global de SCR Gestion.
- L'accueil operationnel charge maintenant seulement le socle necessaire : rapports, equipements, atelier, taches workflow et planning.
- Clients/Sites sont charges a l'ouverture des modules qui en ont besoin : Clients/Sites, SCR Code, Planning, Atelier, Rapport terrain, RH, Utilisateurs, Tableau de bord.
- Formation charge sa progression uniquement quand l'utilisateur ouvre le Centre de formation.
- La version de cache frontend est passee a `20260729-performance-3`.

Impact attendu :

- moins de requetes API au demarrage ;
- ouverture plus rapide apres connexion ;
- meilleure separation entre accueil, RH, comptabilite, formation, atelier et SCR Code ;
- base plus saine avant l'arrivee de milliers d'equipements.

Limite restante :

- le fichier `public/app.js` reste monolithique. Le chargement progressif des donnees est en place, mais le vrai code splitting JavaScript par fichier/module reste une etape future.

## Pagination API compatible

Les endpoints critiques acceptent maintenant une pagination facultative, sans casser les appels existants.

Endpoints prepares :

- `/api/reports`
- `/api/clients`
- `/api/sites`
- `/api/equipment-assets`
- `/api/quotes`
- `/api/invoices`

Parametres disponibles selon les endpoints :

- `page`
- `limit`
- `search`
- `clientId`
- `siteId`
- `status`
- `includeArchived`

Si aucun parametre de pagination/recherche n'est fourni, l'ancien comportement reste conserve pour eviter une regression immediate. Si une page est demandee, l'API renvoie aussi :

- `pagination.page`
- `pagination.limit`
- `pagination.total`
- `pagination.pageCount`
- `pagination.hasMore`

Cette etape prepare la migration progressive des tableaux vers une pagination serveur stricte.

## Verifications locales

- Syntaxe JavaScript verifiee pour `public/app.js`.
- Syntaxe JavaScript verifiee pour `public/terrain/app.js`.
- Syntaxe JavaScript verifiee pour `public/portail-client/app.js`.
- Syntaxe JavaScript verifiee pour `deploy/www/assets/js/site.js`.
- Syntaxe JavaScript verifiee pour `server.js`.
- Serveur local lance sur `http://127.0.0.1:4173/`.
- Page d'accueil locale verifiee : `dashboard-charts.js` n'est plus charge dans le HTML initial.
- Les fichiers WebP sont servis avec le bon type `image/webp`.

## Verifications production

- `https://app.scrtogo.com/` repond en HTTP 200.
- `scr-app` est `Up`.
- `scr-nginx` est `Up`.
- `scr-postgres` est `healthy`.
- Les logs applicatifs ne signalent pas d'erreur de demarrage apres correction.
- Gzip est confirme par `Content-Encoding: gzip` sur JS/CSS.
- WebP est confirme par `Content-Type: image/webp`.

## Points qui ralentiront la plateforme si rien n'est fait

1. Chargement global apres connexion

Le demarrage de l'application charge encore trop de modules et donnees d'un coup. A court terme cela reste acceptable, mais a moyen terme cela deviendra le principal frein.

2. Absence de pagination serveur stricte

Les listes clients, sites, equipements, rapports, devis, factures et documents doivent accepter `page`, `limit`, `search`, `clientId`, `siteId`, `status`.

3. Bundle principal trop gros

`public/app.js` contient encore beaucoup de modules dans un seul fichier : accueil, clients, equipements, formation, atelier, comptabilite, RH, utilisateurs, QHSE, rapports. Le code splitting reel doit devenir une priorite.

4. Bibliotheque Excel

`public/scr-code/xlsx.full.min.js` pese environ 930 Ko. Elle est deja chargee a la demande dans SCR Code et Comptabilite ; il faut garder cette regle et ne jamais la remettre dans le chargement initial.

5. Images originales conservees dans les dossiers publics

Les PNG/JPG lourds existent encore dans `public/assets` et `deploy/www/assets`. Ils servent de fallback ou d'archives, mais les pages doivent continuer a pointer vers WebP/AVIF.

## Recommandations techniques prioritaires

### Priorite 1 - Donnees et API

- Transformer `/api/equipment-assets` en endpoint pagine.
- Transformer `/api/sites` en endpoint pagine.
- Transformer `/api/reports`, `/api/quotes`, `/api/invoices` en endpoints pagines.
- Ajouter recherche serveur avec index adaptes.
- Charger les details d'un client/site/equipement uniquement a l'ouverture de sa fiche.

### Priorite 2 - Frontend

- Continuer la reduction de `loadApp()` vers un bootstrap encore plus minimal :
  - session utilisateur
  - menu autorise
  - compteurs accueil
  - alertes principales
- Garder le chargement des donnees par module uniquement a l'ouverture.
- Introduire une structure par modules :
  - `modules/clients`
  - `modules/equipements`
  - `modules/atelier`
  - `modules/comptabilite`
  - `modules/rh`
  - `modules/formation`
  - `modules/scr-code`
- Garder Recharts et XLSX en lazy loading.

### Priorite 3 - Images et medias

- Continuer WebP pour les images courantes.
- Prevoir AVIF plus tard pour les grandes photos.
- Utiliser `loading="lazy"` pour toutes les images hors premier ecran.
- Generer plusieurs tailles : mobile, tablette, desktop.
- Ne jamais deposer une photo originale de plusieurs Mo comme image directement servie au navigateur.

### Priorite 4 - Serveur

- Conserver gzip actif.
- Etudier Brotli plus tard si Nginx est equipe du module.
- Ajouter des logs de requetes lentes cote API.
- Ajouter des logs SQL lents en mode production controle.
- Conserver des sauvegardes avant chaque migration de schema.

## Sauvegardes realisees

- `/root/scr-before-performance-20260729.tgz`
- `/root/scr-sqlite-before-performance-20260729.sqlite`
- `/root/scr-sqlite-before-performance-indexes-20260729.sqlite`
- `/root/scr-before-lazy-load-20260729.tgz`
- `/root/scr-before-performance-3-20260729.tgz`
- `/root/scr-app.ssl.conf-before-gzip-20260729`

## Prochaines etapes recommandees

- Mesurer Lighthouse mobile et desktop apres deploiement.
- Mettre en place la pagination serveur stricte sur les grandes listes.
- Mesurer le temps d'ouverture de chaque module avec un compte test.
- Ajouter une instrumentation API pour detecter les endpoints depassant 300 ms.
- Continuer le decoupage par route pour les gros modules : Formation, Comptabilite, RH, Atelier, SCR Code, Portail Client.
- Optimiser toutes les futures photos avant ajout dans `assets`.

## Conclusion

La plateforme est aujourd'hui utilisable et beaucoup plus legere qu'avant l'optimisation des images, du cache, du chargement des graphiques, de gzip et du chargement progressif des donnees par module.

Le risque principal pour la suite n'est plus l'ecran de connexion : ce sont les grandes listes non paginees et le fichier JavaScript principal encore trop centralise. Avant d'ajouter beaucoup de donnees reelles, il faut continuer vers une pagination cote serveur et un decoupage reel du code par module.
