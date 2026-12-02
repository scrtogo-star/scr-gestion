# Lot V1 - Etiquettes QR equipements OL125

## Objectif

Generer depuis SCR Code / SCR Gestion des etiquettes QR professionnelles pour les equipements SCR, avec un format compatible avec le gabarit OL125.

Le premier livrable est volontairement limite a une page test de 10 extincteurs Moov reels afin de verifier physiquement :

- l'alignement sur la planche;
- la lisibilite du code complet equipement;
- la qualite du scan QR;
- le rendu du logo SCR et des informations client/site.

## Format retenu

Le gabarit OL125 exact correspond a une feuille Letter 8.5 x 11 pouces, avec 10 etiquettes de 4 x 2 pouces :

- 2 colonnes x 5 lignes;
- marge haute: 0.5 pouce;
- marge gauche: 0.18 pouce;
- espacement horizontal: 0.14 pouce;
- espacement vertical: 0.

Important : OL125 n'est pas un format A4 natif. Pour respecter le gabarit exact, le PDF est donc genere en format Letter.

## Contenu d'une etiquette

Chaque etiquette contient :

- logo SCR;
- type d'equipement;
- client;
- site;
- QR code permanent de l'equipement;
- mention `SCANNER L'EQUIPEMENT`;
- mention `ACCEDEZ AU DOSSIER DE VIE NUMERIQUE`;
- code complet de l'equipement en blanc sur bandeau rouge.

Le code complet est conserve, par exemple `EXT-MOOV-ADET-001`. Le systeme n'affiche pas uniquement le numero court.

## Integration application

Dans `SCR Code`, un bouton `Imprimer QR codes` a ete ajoute dans la barre d'actions.

Options prevues :

- page test Moov de 10 equipements;
- equipement selectionne;
- plusieurs equipements par code;
- tous les equipements d'un site;
- tous les equipements d'une tournee.

L'API ajoutee est :

```text
GET /api/equipment-assets/qr-labels.pdf
```

Parametres disponibles :

```text
mode=moov-test
mode=codes&codes=EXT-MOOV-ADET-001,EXT-MOOV-ADET-002
mode=site&siteId=<id_site>
mode=tour&tour=<nom_tournee>
```

## Page test generee

Fichier genere :

```text
output/pdf/SCR-QR-OL125-MOOV-TEST-10.pdf
```

Controle technique :

- statut API: 200;
- nombre de pages: 1;
- format: Letter 612 x 792 pt;
- nombre de codes extraits du PDF: 10;
- equipements Moov actifs apres generation: 120.

Codes inclus dans la page test :

```text
EXT-MOOV-ADAN-001
EXT-MOOV-ADET-001
EXT-MOOV-ADET-002
EXT-MOOV-ADOG-001
EXT-MOOV-AFOD-001
EXT-MOOV-AGAV-001
EXT-MOOV-AGBA-001
EXT-MOOV-AGBO-001
EXT-MOOV-AGBO-002
EXT-MOOV-AGOD-001
```

## Precaution d'impression

Pour le test physique, imprimer en taille reelle :

- echelle 100 %;
- ne pas choisir `Adapter a la page`;
- verifier que l'imprimante utilise bien le papier Letter / OL125;
- tester le scan de 2 ou 3 QR codes avant de lancer une serie complete.

## Donnees Moov

Aucun code equipement Moov existant n'a ete modifie. La generation lit les donnees de la base centrale et produit uniquement un PDF.
