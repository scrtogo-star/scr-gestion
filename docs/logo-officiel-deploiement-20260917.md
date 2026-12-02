# Logo officiel SCR - 17 septembre 2026

Fichier de reference : `public/assets/1.scr-logo-officiel.webp`.
SHA256 : `d673a1504881bf4290a42829973b2b01be7ad1cc1b6d960ae03aa747980915e7`.

## Perimetre publie

- Entetes des rapports PDF, y compris pages suivantes et variantes.
- Entetes HTML partages des documents et rapports.
- SCR Gestion, SCR Code, SCR Terrain, portail client et site public.
- Versions des ressources et du cache applicatif Terrain actualisees.
- Logo des devis et factures conserve sans modification du fichier.

Les images du site public et de l'application sont identiques au fichier valide.
Les anciens PDF deja telecharges ne sont pas reecrits. Les nouvelles generations
utilisent le logo officiel. Aucune donnee metier n'a ete supprimee ou modifiee.

## Sauvegarde et publication

Sauvegarde verifiee : `/opt/scr-app/backups/official-logo-20260917-094136`.
SQLite : integrite OK. Archives application, site public, medias et export
PostgreSQL : sommes SHA256 verifiees et contenu des archives liste.

Seul le service Docker `app` a ete reconstruit et redemarre. Les volumes,
PostgreSQL et nginx ont ete conserves.

Attention : des evolutions locales des formulaires Terrain ne sont pas encore
en production. Elles ont ete exclues de cette publication. Pour les fichiers
Terrain concernes, la version de production a servi de base, avec uniquement
les changements de logo, de dimensions et de cache.

## Verifications

- Syntaxe JavaScript des fichiers modifies : OK.
- PDF de demonstration genere localement et dans le conteneur de production.
- Rendu du logo verifie sur la premiere page et les pages suivantes.
- Ecran de connexion verifie dans le navigateur en production.
- Affichage local mobile controle a 390 px sans debordement horizontal.
- Logos servis en HTTPS sur app.scrtogo.com et www.scrtogo.com : HTTP 200,
  empreintes identiques au fichier officiel.
- Base SQLite apres publication : quick_check OK.
- Services actifs, aucune erreur dans les logs applicatifs de demarrage.
