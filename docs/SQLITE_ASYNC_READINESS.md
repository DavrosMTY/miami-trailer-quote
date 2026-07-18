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

## Expected SQLite Position

Future architecture:

```text
UI
-> Async services
-> Async repository contracts
-> SQLite repository
```

The LocalStorage adapter can remain as a fallback, migration source, or development provider.

## Future SQLite Repository Scope

Recommended first tables:

- `customers`
- `quotes`
- `quote_counters`
- `settings`
- `migration_log`

Quote rows should preserve the Quote Domain Model v2 snapshot as authoritative historical data.

## Migration Source

The migration source remains:

```text
miami-trailer-quote-storage-v1
```

The migration should be one-time, user-confirmed, and backed by export or backup before writes occur.

## Not Ready Yet

Before implementing SQLite, define:

- Tauri SQL plugin choice and permissions
- database file location
- backup and rollback behavior
- migration idempotency rules
- installer/update behavior when schema migrations are pending
- tests comparing LocalStorage adapter and SQLite repository behavior
