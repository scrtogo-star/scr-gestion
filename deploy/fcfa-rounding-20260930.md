# FCFA rounding release - 2026-09-30

- Production image: 64faaa8b6236; previous image: 1d195e198002.
- Backup: /opt/scr-app/backups/fcfa-rounding-20260930. SQLite integrity, archives and SHA256 checked.
- Rollback image: scr-app-rollback:fcfa-rounding-20260930.
- Changed only selected financial functions in server.js and public/app.js, the app.js cache version in public/index.html, and the gross-discount summary in scripts/generate_financial_pdf.py.
- New/editable documents: round gross line amounts, line/global discounts and tax to the nearest franc; derive total from subtotal plus rounded tax. Percentages remain fractional if desired.
- Frozen documents: preserve stored discounts, line totals, subtotal, tax and total. Existing decimal monetary formatting retained for historical values. No migration or retroactive rounding.
- Production quote/invoice row hashes identical before and after deployment. No financial document created or modified during deployment.
- Tested backend calculations, temporary SQLite round-trip, quote-to-invoice conversion, frozen historical amounts, UI arithmetic, percentages and 100% discounts. Synthetic PDFs of 1 and 45 lines pass text/pagination checks; invoice rendered and inspected.
- Only app service restarted. HTTPS homepage serves new version; startup logs clean.
- Disk after predeployment backup: 85%, 5.7 GB available. Latest backup retained.
