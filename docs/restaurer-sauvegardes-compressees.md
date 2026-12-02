# Sauvegardes SCR compressees

Les anciennes copies SQLite de `/opt/scr-app/backups` peuvent etre conservees
sous la forme `scr.sqlite.gz`. Il ne s'agit pas d'une suppression de sauvegarde.
Le fichier extrait est identique octet pour octet a la copie SQLite d'origine.

## Controles

- `compression-history.jsonl` enregistre le chemin, les tailles et les empreintes
  SHA256 avant et apres compression.
- `scr.sqlite.gz.sha256` permet de verifier l'archive dans son repertoire.
- Les fichiers `SHA256SUMS` existants sont actualises pour l'archive compressee.
- `SHA256SUMS.before-compression` conserve l'ancien manifeste des copies brutes.
- Les sauvegardes recentes (sept derniers jours) restent non modifiees lors
  du nettoyage ponctuel du 29 septembre 2026.

## Extraire pour controle

Dans le repertoire de la sauvegarde choisie :

```sh
sha256sum -c scr.sqlite.gz.sha256
gzip -t scr.sqlite.gz
gzip -dc scr.sqlite.gz > /chemin/temporaire/scr-restauration.sqlite
sha256sum /chemin/temporaire/scr-restauration.sqlite
```

Comparer la derniere empreinte a `original_sha256` dans le journal de compression,
puis verifier `PRAGMA integrity_check;` avec SQLite. Ne jamais extraire directement
sur la base active. Une restauration de production demande une procedure separee,
une sauvegarde de l'etat courant et l'arret des ecritures.

## Limites de stockage

Le fichier `/etc/systemd/journald.conf.d/60-scr-disk-limits.conf` plafonne les
journaux persistants a 300 Mo et les journaux temporaires a 100 Mo, avec une
reserve disque de 2 Go. Aucun volume Docker de donnees ne doit etre purge.

Le script quotidien existant de sauvegarde et sa conservation sur 14 jours
n'ont pas ete modifies. Ces copies locales ne remplacent pas une sauvegarde
hors serveur. Un emplacement externe reste a choisir avec le proprietaire.

## Maintenance manuelle

L'outil installe sur le serveur est `/usr/local/sbin/scr-compress-old-backups.py`.
Il n'est pas planifie automatiquement. La commande sans `--apply` ne fait
qu'un inventaire des fichiers SQLite de plus de sept jours.

```sh
python3 /usr/local/sbin/scr-compress-old-backups.py
nice -n 15 ionice -c 3 python3 /usr/local/sbin/scr-compress-old-backups.py --apply
```

L'outil refuse de remplacer une copie brute dont le contenu a change pendant
la lecture ou dont l'empreinte ne correspond pas au manifeste. Une copie brute
n'est retiree qu'apres verification de sa version compressee et enregistrement
des empreintes. Les autres fichiers de sauvegarde ne sont pas modifies.
