# SQLite Migration Preparation

Date: 2026-07-17

SQLite is intentionally not implemented in this phase.

## Prepared Boundary

The app now has an explicit persistence provider:

```text
UI -> Async services -> Async repository contracts -> Async LocalStorage adapter -> LocalStorage repository
```

A later phase can add:

```text
UI -> Async services -> Async repository contracts -> SQLite repository
```

without rewriting the UI-facing `customerService` and `quoteService` persistence contracts again.

## Approved Next SQLite Steps

The detailed sequence is defined in `SQLITE_IMPLEMENTATION_ROADMAP.md`:

1. 3D.2: minimal official Tauri SQL plugin and fixed app-data path proof.
2. 3D.3: schema migrations and SQLite repositories.
3. 3D.4: transactional LocalStorage importer and verification report.
4. 3D.5: atomic provider activation and installed-app QA.
5. 3D.6: backup, restore, recovery, and closure.

## Designed Tables

- `customers`
- `quotes`
- `quote_line_items`
- `quote_adjustments`
- `quote_attachments_metadata` (contract only)
- `quote_counters`
- `settings`
- `schema_migrations`
- `app_metadata`
- `data_imports`
- `migration_events`

Quote rows use a deliberate hybrid model: relational identity, status, timestamps, totals, customer relation, line items, and adjustments; JSON for immutable variable snapshots and the complete domain-model compatibility envelope.

Use Quote Domain Model v2 as the source snapshot for that column. Do not infer historical prices from the live catalog during migration.

## Data To Preserve

- Customer identity and contact fields.
- Quote number.
- Status.
- Dates.
- Customer snapshot inside each quote.
- Trailer configuration snapshot.
- Equipment snapshot.
- Unit prices and quantities.
- Fees.
- Discounts.
- Taxes.
- Calculation breakdown.
- Totals.
- Notes.
- Terms.

## Design References and Remaining Risks

Definitive decisions are in `SQLITE_ARCHITECTURE.md`, `SQLITE_SCHEMA_DESIGN.md`, `SQLITE_MIGRATION_STRATEGY.md`, `SQLITE_BACKUP_ROLLBACK.md`, and `SQLITE_SECURITY_MODEL.md`.

- Installed-Windows QA must confirm Tauri app-data path and exact generated plugin permission identifiers.
- Historical quotes may depend on catalog state unless snapshots are treated as authoritative.
- Browser `localStorage` profiles are user/profile specific.
- Invalid JSON recovery should not silently delete recoverable records.
- Code signing/updater strategy should be settled before production database migrations.
