# SCR Gestion terrain

Application web de suivi terrain et commercial avec acces par roles.

## Lancement

```bash
npm start
```

Puis ouvrir `http://127.0.0.1:4173`.

Prototype SCR-QR:

```text
http://127.0.0.1:4173/scr-qr/
```

Si `node` n'est pas dans le PATH, lancer directement le serveur avec un runtime Node 18+:

```bash
node server.js
```

## Comptes de demonstration

- Technicien: `tech@scr.local` / `terrain123`
- Commercial: `commercial@scr.local` / `vente123`
- Direction: `direction@scr.local` / `admin123`

## Securite et roles

- Les sessions utilisent un cookie `HttpOnly` avec `SameSite=Strict`.
- Les mots de passe sont stockes avec PBKDF2 et sel unique.
- Le serveur refuse l'acces commercial aux techniciens avec un controle cote API.
- Les donnees applicatives sont stockees dans `data/scr.sqlite`.
- Le role direction peut creer, modifier et desactiver les comptes utilisateurs.
- Les rapports terrain peuvent etre specialises par type: extincteurs, RIA, alarme incendie, desenfumage, BAES, compartimentage, signalisation, audit, correctif et formation.
- Chaque rapport peut recevoir des fichiers ou photos rattaches au resume, aux anomalies et aux recommandations.
- Chaque rapport dispose d'un export imprimable pour enregistrer un PDF depuis le navigateur.
- Chaque rapport peut preparer un courriel client avec le resume, les anomalies et les recommandations.
- Les rapports peuvent inclure des equipements controles avec numero/QR, emplacement, type, modele, statut, action, notes, photo et checklist OK/Non conforme/N/A.
- En production, deployer derriere HTTPS et definir `HOST` selon l'environnement.
- Les techniciens peuvent seulement creer et consulter leurs propres rapports terrain.
- Les devis, prix, factures, marges et paiements sont limites aux roles commercial et direction.
- L'espace commercial gere les opportunites, devis, marge, facture, paiement, relance et transformation d'un rapport terrain en opportunite a chiffrer.
- Le module devis interne inclut un catalogue SCR, creation et modification de devis, statuts, validite, lignes detaillees, calcul taxes/total, export PDF et email client.
