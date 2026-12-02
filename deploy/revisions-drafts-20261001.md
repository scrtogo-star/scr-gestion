# Quote revisions and local draft recovery

- Image 215297c9d709; rollback scr-app-rollback:revisions-drafts-20261001 (d0c72d1f5d68).
- Verified backup /opt/scr-app/backups/revisions-drafts-20261001 and consistent SQLite backup /app/data/audit-backups/revisions-drafts-20261001/before.sqlite.
- Additive quote_revisions table, draft revisions, original retained and archived on approval, revision PDF notice, guards against duplicate invoicing across versions.
- Quote/invoice local browser draft recovery scoped to signed-in user and document; seven-day recovery window; explicit server save still required. No server autosave or protection of unrelated modules claimed.
- Existing invoice catalog loading no longer reapplies defaults to an existing/restored document.
- Only app restarted. Quotes/invoices/clients/reports row digests unchanged; synthetic production PDF generation passed. HTTPS and published cache version checked; no errors in inspected logs.
- Revision tests, draft recovery browser tests, and financial calculation regressions passed. No real quote revised during deployment tests.
- Unrelated local report changes excluded from staged server.
- Disk: 93%, 2.9 GB free. Old archived backups remain pending explicit deletion authorization.
