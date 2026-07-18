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

## Recommended Next SQLite Steps

1. Add Tauri SQL plugin only in the SQLite phase.
2. Create SQLite schema for customers, quotes, quote counters, and settings.
3. Preserve raw quote snapshot JSON for historical quote accuracy.
4. Add one-time migration from `miami-trailer-quote-storage-v1`.
5. Add backup/export before migration.
6. Add rollback documentation.
7. Add tests comparing LocalStorage adapter and SQLite repository behavior.
8. Validate migration in dev, release smoke, and installer-installed app.

## Suggested Tables

- `customers`
- `quotes`
- `quote_counters`
- `settings`
- `migration_log`

Quote rows should include a JSON snapshot column until the model is normalized safely.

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

## Risks

- SQLite location and permissions are not defined yet.
- Historical quotes may depend on catalog state unless snapshots are treated as authoritative.
- Browser `localStorage` profiles are user/profile specific.
- Invalid JSON recovery should not silently delete recoverable records.
- Code signing/updater strategy should be settled before production database migrations.
