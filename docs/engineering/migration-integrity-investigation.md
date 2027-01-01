# Migration integrity investigation

**Status:** Investigation in progress  
**Scope:** Repository source only; no database connection was made  
**Branch:** `audit/migration-integrity-inventory`

## Why this document exists

The migration directory contains repeated numeric prefixes and repeated staff-login table declarations. These patterns require reconciliation before further schema changes. A filename inventory cannot establish which migrations were applied to any deployed database.

## Findings from the current repository tree

The following migration filenames exist:

| Prefix | File |
|---|---|
| 001 | `001_initial_orders.sql` |
| 002 | `002_add_bank_payment_methods.sql` |
| 003 | `003_needs_clarification_status.sql` |
| 004 | `004_payment_destination_settings.sql` |
| 005 | `005_customer_order_edits.sql` |
| 006 | `006_customer_delivery_coordinates.sql` |
| 007 | `007_delivery_zones.sql` |
| 008 | `008_order_create_idempotency.sql` |
| 009 | `009_sms_notification_outbox.sql` |
| 009 | `009_staff_login_attempts.sql` |
| 010 | `010_reservation_requests.sql` |
| 011 | `011_staff_login_attempts.sql` |

The repeated `009` prefix makes ordering dependent on the migration runner's filename sorting behavior. The repeated staff-login migration name indicates that the history may contain an earlier attempt and a later corrective migration, but source inspection alone cannot establish the intended canonical history.

The earlier staff-login migration enables row-level security. The later migration uses `CREATE TABLE IF NOT EXISTS` and grants privileges. If the earlier migration was already applied, the later conditional table creation does not by itself disable RLS or create a policy. Whether this blocks the application role depends on the deployed schema, grants, policies, role attributes and connection identity.

## Read-only diagnostic

Run:

```powershell
node scripts/audit-migrations.mjs
```

The script inventories:
- Numeric filename prefixes and duplicates.
- Tables for which scanned migration text enables RLS.
- Whether a corresponding `CREATE POLICY` declaration appears anywhere in the scanned migration files.
- Repeated `CREATE TABLE IF NOT EXISTS` declarations.

The script is intentionally advisory and returns success when it finds anomalies. It is a lexical inventory, not a SQL parser, migration runner, schema validator or CI gate. It does not connect to PostgreSQL and does not modify files or databases.

## Required investigation before changing migration history

A database owner/operator should perform a separately approved, read-only inspection against each relevant database environment and record:

1. The actual migration ledger/table used by the deployment process, if any.
2. Which migration files have been applied and in what order.
3. The current definition of the staff-login table.
4. Whether RLS is enabled on that table.
5. The complete set of policies attached to it.
6. Table, sequence and schema privileges for the runtime database role.
7. Whether the application connects as a table owner, a role with BYPASSRLS, or an ordinary runtime role.
8. Whether production, preview and development databases have diverged.

Do not infer migration state from the repository, a local development database, or a successful build.

## Safe remediation sequence

1. Preserve the existing migration files and their checksums.
2. Capture the live schema and migration history read-only.
3. Reproduce the relevant migration sequence against a disposable PostgreSQL database.
4. Determine whether the two staff-login migrations are intended as historical steps, duplicates, or conflicting definitions.
5. Write a new forward-only corrective migration if the deployed schema needs correction.
6. Test both fresh-database replay and upgrade-from-existing-schema paths.
7. Obtain explicit review before applying any migration to a shared or production database.

Do not rename or reorder already-applied migrations merely to make the filenames look sequential. That can break migration ledgers and existing installations.

## Current decision

**No migration was renamed, edited, replayed or applied. No production or preview database was accessed.** This branch adds a source-only diagnostic to make the repository anomalies repeatable and visible. Database-state reconciliation remains a separate gated operation.
