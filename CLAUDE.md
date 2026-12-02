# SCR Gestion — notes de travail

Application web de SCR (Sécurité Contre l'Incendie, Lomé) en production sur https://app.scrtogo.com.
Propriétaire et décideur : Josias (Directeur Général). Échanges en français.

## Architecture
- `server.js` : serveur Node.js unique (API + rôles + règles métier). Base SQLite `data/scr.sqlite`, interrogée via le binaire `sqlite3` (spawnSync).
- `public/app.js` : interface interne SCR (SPA sans framework). `public/portail-client/` : portail client.
- Rôles : internes (`super_admin`, `admin`, `manager`, `sales`, `technician`, `accountant`) et portail (`client_*`).
  Un compte `client_*` ne voit que les sociétés de `client_portal_access` / `client_portal_company_grants`.
- Production : serveur Hetzner, Docker (`scr-app`, nginx), code dans `/opt/scr-app`, releases dans `/opt/scr-app/releases/<date>-<nom>`.

## Règles
- Ne jamais committer : base de données, sauvegardes, clés, documents clients (voir `.gitignore`).
- Rien en production sans l'accord de Josias. Tester d'abord sur une copie locale de la base.
- Chaque publication : contrôle d'empreinte de la version en ligne, sauvegarde de la base, image de retour arrière, note dans `deploy/<nom>-<date>.txt`.
- Incrémenter le paramètre de cache `app.js?v=` dans `public/index.html` quand `app.js` change.
