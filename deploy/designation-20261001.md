# Quote designation formatting deployment

- Production image a38898dc86bc; rollback scr-app-rollback:designation-20261001 (b8557b639ea5).
- Verified file backup /opt/scr-app/backups/designation-20261001; consistent SQLite backup with integrity check /app/data/audit-backups/designation-20261001/before.sqlite.
- Only quote designation editor, selection-preserving bold button, styles/cache, cleanDescriptionRuns/cleanQuoteLines and financial PDF styled wrapping deployed. Unrelated local report changes excluded.
- Quotes/invoices/clients full-row digests identical before/after. Reports checked separately: only RAP-2026-0457 status changed from Soumis validation to Valide, matched by dossier event 2026-10-01T11:37:23.136Z. No report removed; concurrent validation preserved.
- One transient security audit SQLite lock warning at restart. Subsequent 60-second log check empty. HTTPS index responds and serves designation-selection-fix cache version.
- Production synthetic PDF generation passes with bold/multiline text. Local browser tests cover selection loss, formatting, text preservation and line ordering; existing financial and multipage tests passed.
- Only app restarted. No schema change, data restoration or volume deletion. Disk before backup: 4.5 GB free (88% used).
