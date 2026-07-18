# SQLite Migration Preparation

Date: 2026-07-17

SQLite is intentionally not implemented in this phase.

## Prepared Boundary

The app now has an explicit persistence provider:

```text
UI -> Services -> Repository contracts -> LocalStorage repository
```

A later phase can add:

```text
SQLite repository
```

without rewriting the UI-facing `customerService` and `quoteService` contracts immediately.

## Recommended Next SQLite Steps

1. Decide whether service APIs become async.
2. Add Tauri SQL plugin only in the SQLite phase.
3. Create SQLite schema for customers, quotes, quote counters, and settings.
4. Preserve raw quote snapshot JSON for historical quote accuracy.
5. Add one-time migration from `miami-trailer-quote-storage-v1`.
6. Add backup/export before migration.
7. Add rollback documentation.
8. Add tests comparing LocalStorage and SQLite repository behavior.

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

- Existing services are synchronous.
- Historical quotes may depend on catalog state unless snapshots are treated as authoritative.
- Browser `localStorage` profiles are user/profile specific.
- Invalid JSON recovery should not silently delete recoverable records.
- Code signing/updater strategy should be settled before production database migrations.
