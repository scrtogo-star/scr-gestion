# Atelier safety deployment - 2026-10-02

Target: app.scrtogo.com, 178.104.43.62, /opt/scr-app.

## Scope

- Require tests and final control before ready/returned transitions, with Direction/admin authorization.
- Preserve omitted workshop PATCH fields; explicit empty values remain supported.
- Prevent reception of equipment still ready for delivery in an existing workshop record.
- Save reception batches atomically, rolling back on validation or SQL errors.
- Align frontend status actions with these permissions.

Only server.js, public/app.js and public/index.html were published. Server changes were staged selectively from the deployed baseline; unrelated local report changes were excluded.

## Recovery

- Source backup: /opt/scr-app/backups/workshop-safety-20261002; SHA256 verification passed.
- SQLite backup (container path): /app/data/audit-backups/workshop-safety-20261002/before.sqlite; integrity_check passed.
- Previous image: scr-app-rollback:workshop-safety-20261002, df2afe8771ec7b3e779978598e9c9f940175762805cf4780cf01d9e9f809e0e6.
- New image: 1e5cbd5889c9ec814a481ac127f2d8d2a05ed03b5f2b17a88d19088bdebd7bca.

Only the app service was recreated. No database reset or volume deletion. Nginx and PostgreSQL were not restarted.

## Verification

Local route/permission/client-site tests and isolated SQLite rollback tests passed; staged server syntax and safety tests passed. Synthetic mobile UI checked for Direction and technician roles.

Production HTTPS index and app.js requests succeeded. Cache version: 20261002-workshop-safety. Served app.js SHA256 matches the release: 9b0c2d42df697fe96c97e828a5d721894b5a127aeb0d1d11d0089092b467c223.

Post-deployment full-row hashes match the SQLite backup for quotes (27), invoices (27), clients (33), reports (722), workshop_orders (5), workshop_order_items (7), workshop_items (0), workshop_pickups (7), equipment_assets (1379). These are raw table counts, not active-record counts.

App startup logs contained no errors. Disk: 56% used, 17 GB available. No live reception was created for testing and no physical-phone end-to-end test was performed.
