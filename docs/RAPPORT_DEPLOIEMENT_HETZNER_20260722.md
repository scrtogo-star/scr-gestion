# Rapport de deploiement Hetzner - 22/07/2026

## Objectif

Deployer sur le serveur Hetzner `scr-app` la derniere version validee de SCR Plateforme Securite Incendie, sans supprimer les donnees de production existantes et sans ecraser les utilisateurs de production.

URL de production :

```text
https://app.scrtogo.com/
```

## Sauvegardes realisees

Avant deploiement :

```text
/home/scr/production-backups/predeploy-20260722-005649/app-data.tar.gz
/home/scr/production-backups/predeploy-20260722-005649/postgres.sql.gz
```

Apres deploiement et import Moov :

```text
/home/scr/production-backups/postdeploy-20260722-010225/app-data.tar.gz
/home/scr/production-backups/postdeploy-20260722-010225/postgres.sql.gz
```

## Code deploye

Release serveur :

```text
/home/scr/releases/scr-gestion-20260722-qr-ol125
```

Image Docker :

```text
scr-gestion-app:20260722-qr-ol125
```

Le conteneur `scr-app` a ete remplace en conservant :

- le volume Docker `scr-gestion_scr_app_data`;
- le reseau Docker `scr-gestion_scr_net`;
- les conteneurs `scr-nginx` et `scr-postgres`;
- les certificats HTTPS existants.

L'ancien conteneur a ete conserve pour rollback sous le nom :

```text
scr-app-predeploy-20260722-qr-ol125
```

## Donnees importees

La base de production etait vide cote metier avant import :

```text
clients=0
client_sites=0
equipment_assets=0
moov_assets=0
users=5
```

Import effectue uniquement sur le perimetre Moov reel :

```text
clients=1
sites=120
equipment_assets=120
moov_assets=120
users=5
reports=0
```

Les utilisateurs de production ont ete conserves. Les donnees de recette locales `RECETTE TERRAIN SCR` et `TEST` n'ont pas ete importees.

Exemples verifies apres import :

```text
EXT-MOOV-ADAN-001 | ADANKA | T05 | 7.249999 | 1.165486
EXT-MOOV-ADET-001 | ADETA | T06 | 7.125042 | 0.735843
EXT-MOOV-ADET-002 | ADETA2 | T06 | 7.132529 | 0.72936
EXT-MOOV-ADOG-001 | ADOGBENOU | T03 | 7.7378111 | 1.4322309
```

## Fonction QR OL125

La version de production contient :

- bouton `Imprimer QR codes` dans SCR Code;
- dialogue de selection des QR;
- generation PDF OL125;
- script `/app/scripts/generate_qr_labels_ol125.py`;
- Python 3 et ReportLab installes dans l'image Docker.

Test conteneur effectue :

```text
python3 /app/scripts/generate_qr_labels_ol125.py -> /tmp/qr-test.pdf
```

Resultat :

```text
/tmp/qr-test.pdf genere avec succes
```

## Tests effectues

HTTPS :

```text
https://app.scrtogo.com/ -> HTTP 200
https://app.scrtogo.com/scr-code/ -> HTTP 200
```

Redirection HTTP :

```text
http://app.scrtogo.com/ -> 301 vers https://app.scrtogo.com/
```

Services :

```text
scr-app      Up - image scr-gestion-app:20260722-qr-ol125
scr-nginx    Up
scr-postgres Up healthy
docker       active / enabled
```

Politiques de redemarrage :

```text
scr-app      restart=unless-stopped
scr-nginx    restart=unless-stopped
scr-postgres restart=unless-stopped
```

Logs applicatifs :

```text
SCR Gestion disponible sur http://0.0.0.0:4173
```

## Non teste automatiquement

Connexion utilisateur reelle : les mots de passe de production ne sont pas stockes dans le projet, conformement aux bonnes pratiques. La presence des 5 comptes actifs a ete verifiee, mais le test de connexion doit etre effectue par SCR avec les mots de passe definitifs.

Test telephone/tablette : la plateforme est accessible en HTTPS, mais le test physique sur Android reste a realiser par SCR.

## Actions requises par SCR

1. Se connecter a `https://app.scrtogo.com/` avec un compte de production.
2. Verifier l'affichage du module SCR Code.
3. Ouvrir `SCR Code -> Equipements`.
4. Confirmer la presence des 120 equipements Moov.
5. Scanner un QR ou ouvrir une URL de type :

```text
https://app.scrtogo.com/scr-code/#equipment/EXT-MOOV-ADET-001
```

6. Imprimer une page test OL125 en taille reelle, 100 %, sans ajustement a la page.

## Points restant a planifier

- Migration definitive SQLite vers PostgreSQL.
- Sauvegardes externalisees hors Hetzner.
- Test terrain Android.
- Supervision externe HTTP avec alerte.
- Strategie de staging avant les grosses mises a jour.
