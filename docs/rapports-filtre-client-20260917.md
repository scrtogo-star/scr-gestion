# Correctif des filtres Rapports

La selection d'un client remplacait integralement `#view` dans le gestionnaire
`change`, detruisant notamment le select natif actif. Le meme comportement
existait dans la consolidation. Le correctif conserve ces controles montes et
actualise uniquement les resultats, les compteurs et les options dependantes.
Les actions des lignes sont rattachees uniquement aux nouvelles lignes.

Test navigateur isole, genere par `scripts/test-report-filter-browser.cjs` :
600 rapports fictifs, 12 changements successifs de client et de consolidation,
verification des sites lies, recherche sans resultat et action PDF unique.
L'ancienne version echoue sur la conservation du select ; la nouvelle passe.
Une selection navigateur de DEMO SERVAIR retourne les 300 rapports attendus.
Ce test n'utilise ni compte ni rapport client reel.

Sauvegarde production verifiee :
`/opt/scr-app/backups/report-filter-20260917-095728`.

Publication limitee a `public/app.js` et `public/index.html`, version de cache
`20260917-report-filter-stable`. Aucun changement du modele de donnees.
