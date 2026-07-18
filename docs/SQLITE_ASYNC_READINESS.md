# SQLite Async Readiness

Date: 2026-07-17

SQLite is intentionally not implemented in this phase.

## Ready

The app is now ready for a future SQLite repository because:

- UI persistence calls have been migrated to async service usage.
- Customer and quote service methods return Promises for persistence-sensitive operations.
- The active provider exposes async repository contracts.
- LocalStorage remains behind an adapter, not directly behind UI code.
- Tests verify async repository and service behavior.
- Tauri smoke tests verify async persistence inside the WebView.

## Approved Design Position

Future architecture:

```text
UI
-> Async services
-> Async repository contracts
-> SQLite repository
```

The LocalStorage adapter can remain as a fallback, migration source, or development provider.

The definitive design is now documented in:

- `SQLITE_ARCHITECTURE.md`
- `SQLITE_SCHEMA_DESIGN.md`
- `SQLITE_MIGRATION_STRATEGY.md`
- `SQLITE_BACKUP_ROLLBACK.md`
- `SQLITE_SECURITY_MODEL.md`
- `SQLITE_IMPLEMENTATION_ROADMAP.md`

The database will be `appDataDir()/miami-trailer-quote.db`. Activation follows one-time import, verification, and atomic cutover. LocalStorage then remains temporarily read-only; permanent dual-write is rejected.

## Future SQLite Repository Scope

Designed tables:

- `customers`
- `quotes`
- `quote_line_items`
- `quote_adjustments`
- `quote_attachments_metadata` (future contract only)
- `quote_counters`
- `settings`
- `schema_migrations`
- `app_metadata`
- `data_imports`
- `migration_events`

Quote rows should preserve the Quote Domain Model v2 snapshot as authoritative historical data.

## Migration Source

The migration source remains:

```text
miami-trailer-quote-storage-v1
```

The migration is an automatic one-time initialization with verification-gated activation and a required backup before writes. Human approval is reserved for policy decisions and exceptional/conflicting data, not every normal startup.

## Still Not Implemented

The design decisions above are complete, but the plugin, permissions, database file, migrations, repositories, importer, backup service, provider cutover, and SQLite tests remain intentionally unimplemented. Follow phases 3D.2 through 3D.6.
