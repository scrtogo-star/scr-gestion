# Comparaison des controles repetes

Deployee sur app.scrtogo.com le 17 septembre 2026. Aucune consolidation de donnees reelles effectuee.

- La preparation interroge le serveur en mode preview sans insertion.
- Les equipements repetes sont compares par controle, date, technicien, etat, action, notes et checklist.
- Aucun choix automatique. Le motif est facultatif ; le choix du controle reste obligatoire.
- Le serveur verifie les choix et une empreinte des sources avant creation.
- Le registre principal retient une occurrence par equipement. Toutes les sources, photos originales et anomalies restent conservees.
- Les decisions sont enregistrees dans les metadonnees internes du rapport et consultables par la Direction.
- Les statuts des controles sources ne sont pas modifies.

Verification : tests SQLite et consolidation (1200 controles), choix absent/invalide, donnees modifiees apres comparaison, annulation navigateur, caracteres HTML echappes, selection explicite et tests de filtres (600 rapports) passes. Rendu du dialogue verifie avec les styles et tokens SCR.

Publication ciblee de server.js, public/app.js, public/styles.css, public/index.html et du test de consolidation. Les modifications Terrain sans rapport avec cette correction ne sont pas publiees.

Sauvegarde complete verifiee : `/opt/scr-app/backups/control-comparison-20260917-112945` (482 Mo, SQLite integrity_check OK, archives et empreintes SHA256 verifiees, export Postgres inspecte).

Seul le service app a ete reconstruit/redemarre. Tests du conteneur passes, logs de demarrage sans erreur, SQLite quick_check OK, 528 rapports presents. HTTPS 200, HTML avec version control-comparison, empreinte JS publique identique au fichier local : `e3ca80fe771d249632d006aa148bf5ddacfb1e2ac277defab8abbda02f834b94`.

BB Lome : lecture production precedente, 372 controles / 346 equipements, 24 equipements repetes, 3 conflits d'etat. Aucun choix effectue au nom du responsable.

Correction motif facultatif : sauvegarde prealable verifiee `/opt/scr-app/backups/optional-reason-20260917-115238`. Tests serveur motif vide, espaces et absent acceptes ; test navigateur de confirmation sans motif passe. Version interface `20260917-optional-reason`.
