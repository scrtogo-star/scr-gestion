# Designation colors deployment

- Production image: d0c72d1f5d68. Rollback: scr-app-rollback:designation-colors-20261001 (a38898dc86bc).
- File backup: /opt/scr-app/backups/designation-colors-20261001; SHA256 verification passed.
- SQLite backup: /app/data/audit-backups/designation-colors-20261001/before.sqlite; integrity check passed.
- Deployed shared quote/invoice designation editor, bold, black/gray/SCR red, red bullets, color persistence and financial PDF rendering. Cache version: 20261001-designation-colors.
- Server patch limited to cleanDescriptionRuns; unrelated local report changes excluded.
- Only app recreated. No schema changes, volume deletion or database restoration.
- Full row digests unchanged for quotes, invoices, clients and reports.
- Production synthetic quote and invoice PDF tests passed. HTTPS available; served app.js SHA256 matches local release. Startup logs show no errors.
- Disk after backup: 91% used, 3.5 GB available. Backups retained.
