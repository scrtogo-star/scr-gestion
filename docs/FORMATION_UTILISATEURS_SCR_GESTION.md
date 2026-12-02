# Formation utilisateurs - SCR Plateforme Securite Incendie

## Objectif

Former les utilisateurs SCR a utiliser la plateforme en conditions reelles, sans melanger les essais avec les futurs vrais clients.

La formation doit permettre a chaque profil de comprendre :

- ou se connecter ;
- ce qu'il a le droit de voir ;
- comment creer et suivre les donnees ;
- comment eviter la double saisie ;
- comment tester les workflows principaux.

## Environnement de formation

URL :

```text
https://app.scrtogo.com/
```

Regle importante :

Pendant la formation, utiliser uniquement des donnees de demonstration.

Client de test recommande :

```text
Client : FORMATION SCR
Site : SITE DEMO SCR
Contact : Responsable Formation
Email : formation@scrtogo.com
Telephone : +228 70 28 88 12
```

Equipements de test recommandes :

```text
EXT-FORM-DEMO-001 - Extincteur ABC 6 kg
RIA-FORM-DEMO-001 - RIA DN25
SSI-FORM-DEMO-001 - Centrale detection incendie
```

## Profils a former

### Direction / Administrateur

Doit savoir :

- creer et modifier les utilisateurs ;
- attribuer les roles ;
- consulter les tableaux de bord ;
- valider les rapports ;
- suivre les devis, factures et dossiers ;
- controler les droits d'acces.

### Commercial

Doit savoir :

- consulter les clients et sites ;
- creer un devis brouillon ;
- suivre les opportunites ;
- transformer les besoins terrain en devis ;
- ne pas modifier les donnees techniques sans raison.

### Comptabilite

Doit savoir :

- consulter devis et factures ;
- creer une facture libre si autorise ;
- enregistrer les paiements ;
- suivre les impayes ;
- importer des donnees Odoo seulement apres validation.

### Technicien

Doit savoir :

- utiliser l'application terrain ;
- scanner un QR code ;
- consulter une fiche equipement ;
- creer ou completer un rapport ;
- ajouter photos et fichiers ;
- saisir GPS, anomalies et recommandations ;
- faire signer le client ;
- soumettre le rapport.

### Client / Responsable client

Doit savoir :

- se connecter au portail client ;
- consulter uniquement ses sites ;
- voir les equipements, rapports et documents publies ;
- creer une demande d'intervention ;
- se deconnecter.

## Programme recommande - 1 journee

### Partie 1 - Presentation generale

Duree : 30 minutes

Points a presenter :

- SCR Gestion est la plateforme centrale.
- SCR Code / Application terrain est le module QR et terrain.
- Portail client est la fenetre externe pour les clients.
- Les donnees sont partagees : Client -> Site -> Equipement -> Intervention -> Rapport -> Historique.

Message cle :

```text
Une information saisie une seule fois doit etre reutilisee partout.
```

### Partie 2 - Connexion et roles

Duree : 30 minutes

Exercice :

1. Se connecter avec un compte Direction.
2. Ouvrir le menu Utilisateurs.
3. Verifier les roles disponibles.
4. Creer un compte de test technicien.
5. Creer un compte de test commercial.
6. Creer un compte de test client.
7. Se deconnecter.
8. Tester que chaque profil voit uniquement son menu.

Validation :

- Le technicien ne voit pas devis, factures, marges, paiements.
- Le commercial voit le commercial mais ne valide pas definitivement seul.
- Le client accede uniquement au portail client.

### Partie 3 - Creation Client / Site

Duree : 45 minutes

Exercice :

1. Creer le client `FORMATION SCR`.
2. Creer le site `SITE DEMO SCR`.
3. Ajouter un contact principal.
4. Ouvrir la fiche 360 degres du client.
5. Verifier que le site apparait dans le dossier client.

Validation :

- Le client est visible dans Clients / Sites.
- Le site est rattache au bon client.
- La fiche 360 degres affiche les informations correctement.

### Partie 4 - Creation Equipements et QR

Duree : 60 minutes

Exercice :

1. Aller dans Equipements.
2. Creer un extincteur de test.
3. Creer un RIA de test.
4. Creer une centrale SSI de test.
5. Verifier que chaque equipement a un identifiant unique.
6. Ouvrir le dossier de vie de chaque equipement.
7. Tester l'acces QR.

Validation :

- Chaque equipement appartient au bon site.
- Le QR ouvre le dossier de vie.
- L'historique de l'equipement est visible.

### Partie 5 - Intervention terrain technicien

Duree : 90 minutes

Exercice complet :

1. Se connecter comme technicien.
2. Ouvrir l'application terrain / SCR Code.
3. Scanner ou rechercher `EXT-FORM-DEMO-001`.
4. Ouvrir la fiche equipement.
5. Lancer une intervention de maintenance.
6. Renseigner :
   - etat de l'equipement ;
   - pression ;
   - accessibilite ;
   - signalisation ;
   - observations ;
   - GPS ;
   - photos ;
   - anomalie eventuelle ;
   - recommandation.
7. Ajouter une signature client.
8. Soumettre le rapport.

Validation :

- Le rapport apparait dans SCR Gestion.
- Le dossier de vie de l'equipement est mis a jour.
- Les photos sont visibles.
- Le technicien ne voit aucun prix.

### Partie 6 - Validation responsable

Duree : 45 minutes

Exercice :

1. Se connecter comme Direction ou Responsable.
2. Ouvrir Rapports.
3. Voir le rapport soumis par le technicien.
4. Lire les anomalies.
5. Valider ou demander correction.
6. Generer le PDF.

Validation :

- Le PDF est propre.
- Les photos apparaissent.
- Le rapport est rattache au client, site et equipement.

### Partie 7 - Devis et comptabilite

Duree : 60 minutes

Exercice :

1. Se connecter comme commercial.
2. Creer un devis brouillon pour `FORMATION SCR`.
3. Ajouter 2 lignes de prestation.
4. Verifier TVA 18 %.
5. Soumettre a validation.
6. Se connecter comme Direction.
7. Valider le devis.
8. Generer le PDF.
9. Transformer en facture si besoin.

Validation :

- Le devis est rattache au client.
- Les totaux HT, TVA et TTC sont corrects.
- Le technicien ne voit pas le devis.

### Partie 8 - Portail client

Duree : 45 minutes

Exercice :

1. Creer un identifiant client pour `FORMATION SCR`.
2. Publier un rapport de test vers le portail.
3. Se connecter comme client.
4. Verifier les sites visibles.
5. Consulter le rapport publie.
6. Creer une demande d'intervention.

Validation :

- Le client ne voit que ses donnees.
- Les documents non publies restent invisibles.
- La demande client arrive dans SCR Gestion.

## Scenarios de recette a executer

### Scenario A - Maintenance conforme

Resultat attendu :

- equipement conforme ;
- rapport valide ;
- prochaine maintenance mise a jour ;
- aucune action commerciale.

### Scenario B - Anomalie detectee

Resultat attendu :

- anomalie visible ;
- recommandation creee ;
- action commerciale possible ;
- historique equipement mis a jour.

### Scenario C - Devis puis facture

Resultat attendu :

- devis cree ;
- validation Direction ;
- PDF genere ;
- facture creee depuis devis ;
- suivi comptable possible.

### Scenario D - Portail client

Resultat attendu :

- client connecte ;
- consulte uniquement ses donnees ;
- telecharge un rapport publie ;
- cree une demande.

## Grille de validation

| Point a verifier | OK | Observation |
| --- | --- | --- |
| Connexion Direction |  |  |
| Connexion Technicien |  |  |
| Connexion Commercial |  |  |
| Connexion Client |  |  |
| Creation client |  |  |
| Creation site |  |  |
| Creation equipement |  |  |
| QR code fonctionnel |  |  |
| Rapport terrain cree |  |  |
| Photos visibles |  |  |
| Signature client |  |  |
| PDF rapport correct |  |  |
| Devis cree |  |  |
| Facture creee |  |  |
| Portail client limite aux bonnes donnees |  |  |
| Technicien sans acces prix/factures |  |  |

## Regles a rappeler aux utilisateurs

- Ne jamais creer un client deux fois.
- Toujours commencer par Client -> Site -> Equipement.
- Ne pas utiliser de vraies donnees client pendant les essais.
- Ne jamais importer un fichier Odoo sans previsualisation.
- Toujours verifier le client et le site avant de valider un rapport.
- Les photos doivent etre nettes et utiles.
- Les anomalies doivent etre courtes, precises et exploitables.

## Donnees a supprimer apres formation

Apres les essais, supprimer ou archiver :

- client `FORMATION SCR` ;
- site `SITE DEMO SCR` ;
- equipements `FORM-DEMO` ;
- rapports de test ;
- devis et factures de test ;
- demandes client de test.

Avant suppression, faire une sauvegarde.

