# SCR QR

Première base locale du logiciel SCR QR pour la gestion du parc équipements, les QR codes, les interventions terrain et les rapports administratifs.

## Lancer l'application

Ouvrir `index.html` dans un navigateur.

Cette version est autonome côté navigateur. Les données sont enregistrées dans `localStorage` pour permettre les essais sans serveur.

## Modules inclus

- Tableau de bord du parc équipements.
- Liste et fiche équipement avec URL QR basée sur `https://admin.scrtogo.cloud`.
- Code équipement imprimable au format `EXT-AGL-TOG-001`, avec 3 caractères pour l'équipement, 3 pour le client, 3 pour le site et une séquence de `001` à `999`.
- Création d'équipement avec sélection de la famille : extincteur, RIA, BAES, FM200, IG55, détection incendie, système SSI, hydrant, colonne incendie, pompe incendie, sprinkler ou autre.
- Création d'équipement assouplie : les champs descriptifs sont facultatifs, mais les photos avant/après sont obligatoires.
- Champs de précision lorsque l'équipement ou la marque est défini sur `Autre`.
- Marque `ASENWARE` disponible et sélectionnée automatiquement pour les systèmes SSI.
- Anomalies ouvertes avec gravité, exigence photo et action recommandée.
- Moteur d'état avec matrice des niveaux et règles de contrôle.
- Interventions technicien avec contrôles détaillés.
- Photo justificative obligatoire pour les états critiques.
- Technicien, pièces utilisées, recommandation et signature client dans l'historique.
- Sites et clients avec synthèse du parc.
- Documents, utilisateurs et validations.
- Gestion des utilisateurs avec ajout, modification, suppression, rôles, accès et génération de mots de passe temporaires.
- Calcul automatique de l'état final selon le niveau de gravité maximal.
- Historique des interventions.
- Rapport administratif avec synthèse client, pièces utilisées et export CSV enrichi.

## Règles métier intégrées

- Fréquence SCR numérique : 1, 3, 6 ou 12 mois.
- Prochaine maintenance = dernière maintenance + fréquence SCR.
- Catégorie portatif : 1 kg, 2 kg, 3 kg, 5 kg, 6 kg, 9 kg, 12 kg.
- Catégorie sur roues : 25 kg, 30 kg, 50 kg, 100 kg.
- États finaux : Conforme, À corriger, Maintenance requise, Recharge requise, Hors service, À remplacer.

## Prochaines étapes techniques

- Remplacer la persistance `localStorage` par une API et une base de données.
- Ajouter authentification et rôles : administrateur, superviseur, technicien, client.
- Générer les QR codes côté serveur pour un fonctionnement hors ligne fiable.
- Ajouter upload photos, signatures, GPS et génération PDF.
- Préparer le mode mobile/offline avec synchronisation.
