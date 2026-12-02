# Portal BB status consistency - 2026-10-01

- UI backup verified: /opt/scr-app/backups/portal-status-20261001-091813.
- Rollback image: scr-app-rollback:portal-status-20261001 (8ab4beac3468).
- Deployed image: 4947ea5a7663. Only public/portail-client/app.js and index.html replaced; only app restarted.
- State labels normalized for counts and filters; missing equipment filter added; empty sites explicitly labeled; sector labels harmonized in filters, lists and details; report intervention period displayed instead of only its starting date.
- Separate authorized asset corrections: PMOB-015 -> manquant, CLOG-017 -> anomalie. Verified before-state backup /app/data/audit-backups/bb-asset-states-20261001T091439/before.json; correction events recorded. Report and control source records unchanged.
- Production read-only verification: 468 equipment, 452 conformes, 12 non conformes, 3 surveillance, 1 manquant; no asset/report state mismatches.
- Portal publishes RAP-2026-0665 only, 468 references and 21 findings. Previous publication change separately backed up in /app/data/audit-backups/bb-publication-20261001T083927; RAP-2026-0664 unpublished. This supersedes the publication status recorded in portal-report-20261001.md.
- Unit checks for state/sector/period and PDF URL pass. Browser regression checks for filters, pagination, search focus and mobile layout pass with synthetic data.
- HTTPS portal serves cache version 20261001-status-consistency; startup logs clean. No database reset, volume removal or report modification.
