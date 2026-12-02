# Client portal password management - 2026-10-01

- Production image b8557b639ea5. Rollback image scr-app-rollback:portal-password-20261001 (4947ea5a7663).
- Files backed up with verified checksums under /opt/scr-app/backups/portal-password-20261001.
- Consistent SQLite backup, integrity_check OK: /app/data/audit-backups/portal-password-20261001/before.sqlite. Sensitive backup restricted to mode 600.
- Additive users.passwordChangeRequired INTEGER DEFAULT 0. No existing account forced to change or reset. All 16 existing password hashes verified unchanged after deployment.
- New portal accounts and password resets through /api/client-portal/accounts require renewal. Existing access assignments without password reset are unchanged.
- Authenticated POST /api/account/password verifies current password, requires 12-128 characters and matching confirmation, refuses same password, applies existing login throttling. Revokes all user sessions, rotates current session, records security event without password contents.
- Pending renewal blocks authenticated business APIs; session/logout and password renewal remain accessible. Portal shows mandatory form before bootstrap. Existing clients can change password voluntarily in Parameters.
- Tests: handler validation/rate limit/session rotation/new account flag; mobile browser mandatory form and mismatch handling; existing equipment portal regression suite. Production unauthenticated password request returns 401; startup logs clean.
- Production BB audit unchanged: 468 equipment, RAP-2026-0665 only published, no state mismatches. Reports and equipment not modified.
- Deployed only password-related server changes and portal app/index; unrelated local report changes excluded. Only app restarted, no Docker volume removed.
- Cache version 20261001-account-security. No forgotten-password email workflow added.
