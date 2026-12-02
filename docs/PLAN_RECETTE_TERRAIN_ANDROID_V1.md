# Plan de recette utilisateur Android - SCR V1

Date: 2026-07-19

## Objectif

Tester la V1 en conditions terrain avec un téléphone Android, sans modifier les données Moov réelles.

Scénario à valider:

Connexion technicien -> sélection d'une intervention -> identification ou scan QR d'un équipement -> contrôle de l'équipement -> saisie des informations -> ajout de photos et fichiers -> GPS -> anomalie éventuelle -> signature -> soumission -> validation par le responsable -> génération du rapport PDF -> consultation de l'historique de l'équipement.

## Environnement de test

### Adresse depuis le téléphone Android

Le téléphone doit être connecté au même réseau Wi-Fi que le Mac qui exécute SCR.

URL à ouvrir dans Chrome Android:

```text
http://10.0.0.134:4173/
```

URL locale sur le Mac:

```text
http://127.0.0.1:4173/
```

Feuille QR de recette à ouvrir/imprimer depuis le Mac:

```text
http://127.0.0.1:4173/recette-android-qr.html
```

Depuis Android, la même feuille est accessible ici:

```text
http://10.0.0.134:4173/recette-android-qr.html
```

Le serveur a été relancé en mode réseau local:

```text
HOST=0.0.0.0
PORT=4173
```

Si Android n'ouvre pas la page:

- vérifier que le téléphone et le Mac sont sur le même Wi-Fi;
- désactiver temporairement le VPN du Mac ou du téléphone;
- autoriser Node/SCR dans le pare-feu macOS si une demande apparaît;
- vérifier que le Mac reste éveillé pendant le test;
- essayer depuis le navigateur Android en tapant exactement `http://10.0.0.134:4173/`.

## Comptes de test

### Technicien terrain

```text
Email: tech@scr.local
Mot de passe: terrain123
Rôle: Technicien
```

Ce compte doit voir uniquement les éléments terrain: interventions, rapports, équipements, atelier. Il ne doit pas voir les devis, factures, paiements, marges ou fournisseurs.

### Responsable / Direction

```text
Email: direction@scr.local
Mot de passe: admin123
Rôle: Direction
```

Ce compte sert à valider le rapport soumis par le technicien et à générer le rapport PDF final.

## Données de démonstration créées

Client:

```text
RECETTE TERRAIN SCR
```

Site:

```text
RECETTE TERRAIN - SITE DEMO
```

Intervention affectée au technicien:

```text
RECETTE ANDROID - Controle equipements demo
```

Équipements de recette:

```text
RECETTE-EXT-001
RECETTE-RIA-001
RECETTE-SSI-001
```

Important: ne pas sélectionner les clients/sites Moov pendant ce premier test.

## Étapes de recette

### 1. Connexion technicien

1. Ouvrir Chrome sur Android.
2. Aller sur `http://10.0.0.134:4173/`.
3. Se connecter avec `tech@scr.local` / `terrain123`.

Résultat attendu:

- l'application s'ouvre correctement sur mobile;
- le menu technicien n'affiche pas devis, factures, paiements, marges ou fournisseurs.

### 2. Sélection de l'intervention

1. Aller dans `Accueil` ou `Planning / Mes interventions`.
2. Ouvrir l'intervention `RECETTE ANDROID - Controle equipements demo`.
3. Vérifier le client et le site.

Résultat attendu:

- le technicien voit l'intervention du jour;
- l'intervention est affectée au technicien;
- le client affiché est `RECETTE TERRAIN SCR`.

### 3. Identification ou scan QR équipement

1. Dans le rapport ou le module équipements, rechercher ou saisir le code `RECETTE-EXT-001`.
2. Vérifier que la fiche équipement s'ouvre.
3. Refaire si possible avec `RECETTE-RIA-001` ou `RECETTE-SSI-001`.

Option scan:

1. Ouvrir ou imprimer `http://127.0.0.1:4173/recette-android-qr.html` sur le Mac.
2. Scanner le QR `RECETTE-EXT-001` avec le téléphone Android.
3. Si le scan ne fonctionne pas, saisir manuellement `RECETTE-EXT-001`.

Résultat attendu:

- l'équipement est retrouvé;
- le client, le site, le type, la marque et la prochaine maintenance sont visibles;
- aucune donnée Moov n'est modifiée.

### 4. Création du rapport terrain

1. Depuis l'intervention, cliquer sur l'action de création de rapport.
2. Choisir le type `Maintenance préventive`.
3. Renseigner:
   - heure d'arrivée;
   - heure de départ;
   - statut `Intervention terminée`;
   - résumé de l'intervention.

Texte de résumé conseillé:

```text
Recette terrain Android SCR: contrôle d'un extincteur, test d'ajout de photos, GPS, anomalie et signature client.
```

Résultat attendu:

- le rapport est créé en brouillon;
- le type d'intervention est correct;
- les informations client/site sont reprises sans double saisie.

### 5. GPS

1. Utiliser le champ ou bouton de localisation GPS si disponible.
2. Autoriser Chrome à accéder à la position.
3. Vérifier que latitude et longitude sont renseignées.

Résultat attendu:

- les coordonnées GPS apparaissent dans le rapport;
- si Android refuse la position, noter l'anomalie dans la grille de recette.

### 6. Contrôle équipement

1. Ajouter l'équipement `RECETTE-EXT-001` dans la partie équipements contrôlés.
2. Renseigner:
   - emplacement: `Hall accueil`;
   - type: `Extincteur`;
   - modèle: `Poudre ABC 6 kg`;
   - statut: `Anomalie` ou `Conforme` selon le test choisi.
3. Cocher quelques points de contrôle OK/NOK.

Résultat attendu:

- l'équipement contrôlé apparaît dans le rapport;
- les informations seront visibles dans le PDF;
- l'historique de l'équipement sera mis à jour après création du rapport.

### 7. Ajout de photos et fichiers

1. Ajouter une photo générale du rapport.
2. Ajouter une photo dans `Résumé de l'intervention`.
3. Ajouter une photo ou fichier dans `Anomalies`.
4. Ajouter une photo ou fichier dans `Recommandations`.
5. Ajouter une photo sur l'équipement contrôlé.

Résultat attendu:

- les photos s'affichent dans l'aperçu du rapport;
- les photos sont conservées après enregistrement;
- les photos apparaissent dans le rapport imprimable/PDF.

### 8. Anomalie éventuelle

Créer une anomalie structurée:

```text
Équipement: RECETTE-EXT-001
Emplacement: Hall accueil
Gravité: Haute
Description: Manomètre illisible ou pression à vérifier.
Action recommandée: Prévoir remplacement du manomètre ou contrôle atelier.
Responsable: SCR
Devis requis: oui
```

Ajouter une photo de l'anomalie.

Résultat attendu:

- l'anomalie apparaît dans le tableau des anomalies;
- la gravité est colorée;
- la recommandation apparaît dans le PDF;
- une action pourra être suivie par le responsable.

### 9. Signature client

1. Faire signer dans la zone signature.
2. Enregistrer le rapport.

Résultat attendu:

- la signature apparaît dans l'aperçu;
- le rapport peut être soumis.

### 10. Soumission du rapport

1. Cliquer sur `Soumettre validation` ou changer le statut vers `Soumis validation`.
2. Vérifier que le rapport n'est plus seulement en brouillon.

Résultat attendu:

- le rapport est visible côté Direction;
- une tâche de validation est créée dans le centre d'actions.

### 11. Validation responsable

1. Se déconnecter du compte technicien.
2. Se connecter avec `direction@scr.local` / `admin123`.
3. Aller dans les rapports ou le centre d'actions.
4. Ouvrir le rapport soumis.
5. Valider le rapport.

Résultat attendu:

- le rapport passe au statut `Validé`;
- le planning lié passe automatiquement à `Réalisé`;
- l'action de validation se clôture.

### 12. Génération du rapport PDF

1. Ouvrir l'aperçu du rapport.
2. Cliquer sur `Imprimer / enregistrer PDF`.
3. Choisir `Enregistrer en PDF`.
4. Vérifier le PDF obtenu.

Résultat attendu:

- entête SCR visible;
- informations client/site/technicien visibles;
- résumé lisible;
- anomalies visibles;
- photos visibles;
- signature visible;
- mise en page A4 correcte.

### 13. Historique de l'équipement

1. Revenir dans `Équipements`.
2. Rechercher `RECETTE-EXT-001`.
3. Ouvrir la fiche ou le dossier de vie.
4. Vérifier l'historique.

Résultat attendu:

- le rapport réalisé apparaît dans l'historique de l'équipement;
- la dernière maintenance est mise à jour;
- la prochaine maintenance est recalculée selon la fréquence.

## Grille de validation

| Point testé | Résultat attendu | Statut SCR | Commentaire |
|---|---|---|---|
| Accès Android | Page ouverte via `http://10.0.0.134:4173/` | À tester | |
| Connexion technicien | Connexion réussie | À tester | |
| Droits technicien | Aucun devis/facture/prix visible | À tester | |
| Intervention du jour | Intervention recette visible | À tester | |
| Recherche QR/code | `RECETTE-EXT-001` retrouvé | À tester | |
| Rapport créé | Rapport en brouillon | À tester | |
| GPS | Coordonnées enregistrées | À tester | |
| Photos/fichiers | Photos visibles après enregistrement | À tester | |
| Anomalie | Anomalie visible et gravité colorée | À tester | |
| Signature | Signature visible | À tester | |
| Soumission | Rapport soumis à validation | À tester | |
| Validation Direction | Rapport validé | À tester | |
| Planning | Intervention passée à réalisée | À tester | |
| PDF | PDF A4 avec photos/signature | À tester | |
| Historique équipement | Rapport visible dans l'historique | À tester | |

## Décision après recette

Après le test, classer les observations:

- bloquant avant pilote;
- correction nécessaire mais non bloquante;
- amélioration V2;
- validé sans correction.

Le mode mobile hors ligne/PWA et le portail client restent reportés après la V1 pilote. Pour le pilote, la version web mobile Android est suffisante si les tests ci-dessus sont validés.
