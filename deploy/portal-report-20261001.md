# Portal PDF correction - 2026-10-01

- Backup: /opt/scr-app/backups/portal-pdf-20261001-081008 (consistent SQLite integrity OK, previous portal files, original server.js, previous image ID).
- Rollback tag: scr-app-rollback:portal-pdf-20261001.
- Final image: 8ab4beac3468.
- Portal PDF links now explicitly request client-complete, Carlito, download, without photographic appendix (same photo policy as previous portal).
- Root cause: getVisibleReport returned the lightweight portal listing row for client roles. It now loads full report content after checking publication and client/site access through portalPublishedReports. The full query still requires Valide status.
- Client roles cannot select internal PDF audience/variant.
- Access-denial tests pass for unpublished/other-client/missing-context cases. Portal URL test passes.
- Production read-only test with existing authorized BB portal access: RAP-2026-0664, 64 equipment, 19 source photos, Valide, Carlito PDF generated successfully.
- RAP-2026-0665 has 468 equipment and is Valide but has no portal publication. Its publication was NOT changed. User must authorize publishing this consolidated report.
- No report data or validation changed; no client credentials or sessions changed. Only app restarted. Portal serves updated cache version and startup logs clean.
