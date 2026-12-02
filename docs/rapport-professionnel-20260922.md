# Generateur de rapports professionnels - version locale

Le point d'entree existant `generate_report_safety_hub_demo.py` utilise maintenant
`professional_report.py`. Aucun schema ni enregistrement metier n'est modifie.

## Disponible

- Couverture avec le logo officiel, periode, client, site et statut reel du rapport.
- Calculs prudents : inconnu ne signifie jamais conforme ; non retrouve uniquement
  pour un etat explicitement enregistre. Taux = conformes / controles.
- Repartitions vectorielles generees a partir des lignes retenues.
- Regroupement des constats identiques et des actions ; registre detaille conserve.
- Photos representatives ; variante supplementaire client avec annexe photographique.
- Pagination automatique, titres de colonnes repetes et pied de page constant.
- Signatures facultatives, aucun envoi ou validation automatique.
- Doublons d'identifiants bloques sans selection automatique du controle a conserver.

## Limites de donnees a traiter avant de promettre un audit exhaustif

- L'inventaire de reference historique n'est pas enregistre dans le rapport actuel.
  Il est marque non renseigne, et non remplace par le parc actuel du client.
- Le secteur utilise est celui enregistre dans le controle. Les anciens controles
  sans secteur ne sont pas retroactivement affectes a une zone du registre courant.
- La consolidation existante reste limitee a un client, un site et un type.
  Cette livraison ne modifie pas les regles de consolidation multisite.
- Les photos exportees sont celles deja jointes au rapport. La consolidation
  precedente limite ces photos a 60 et ne reprend pas tous les blobs des controles
  sources. Ce plafond amont n'est pas modifie dans cette livraison.
- Les recommandations manquantes restent a definir par le responsable.

## Verification

`scripts/test-professional-report.py` : 0, 1, 10, 50, 200, 500 et 1000 equipements,
variantes, doublons, longues observations, presence des codes, pagination et limites A4.

`scripts/test-professional-report-payload.cjs` : statuts inconnus, anomalies,
checklists NOK, capacite/secteur et recommandations non inventees.

`scripts/test-report-consolidation.cjs` : sources/revisions preservees,
resolution des conflits, consolidation de 1200 controles.

Exemple fictif : `output/pdf/rapport-professionnel-demo.pdf`.
Pas de deploiement ni de modification des donnees de production.

## Presentation et pictogrammes

La couverture comporte un cartouche de reference, puis des rubriques client,
site, periode et equipe. La synthese utilise six indicateurs hierarchises et un
bandeau de taux de conformite. Les sections sont numerotees.

Les SVG Lucide sont conserves dans `public/assets/icons/reports`, avec leur
licence, et rendus directement en vecteurs PDF via `report_svg_icons.py`.
Ils utilisent tous le rouge SCR, le meme trait et aucun fond decoratif.
La geometrie des icones provient de la bibliotheque, pas de dessins manuels.

`scripts/test-report-svg-icons.py` verifie chaque rendu PDF : presence de traces
vectorielles, pixels rouges, absence de bitmap et respect des limites.
