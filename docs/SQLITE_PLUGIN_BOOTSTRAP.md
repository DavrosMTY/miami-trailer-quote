# SQLite Plugin Bootstrap

Date: 2026-07-18  
Phase: 3D.2

## Installed versions

- `@tauri-apps/plugin-sql`: `2.4.0` (`^2.4.0` lock-resolved to 2.4.0)
- `tauri-plugin-sql`: `2.4.0`, feature `sqlite` only
- Existing Tauri packages were not intentionally upgraded.

Rust registers `tauri_plugin_sql::Builder::default().build()`. The `main` capability adds `sql:default` and `sql:allow-execute`; the existing scoped opener permission remains unchanged.

## Bootstrap API

`www/services/persistence/sqlite-bootstrap.js` exposes `isTauriRuntime()`, `openBootstrapDatabase()`, `runBootstrapCheck()`, and `closeBootstrapDatabase()`.

The fixed logical URL is `sqlite:miami-trailer-quote.sqlite3`. The plugin resolves it under the application data directory. No absolute path, `file://` URL, executable directory, repository path, temporary directory, or manual `appDataDir()` construction is used to open it.

The only table is `mtq_sqlite_bootstrap_check` with `id`, `value`, and `created_at`. The suggested `sqlite_bootstrap_check` cannot be used because SQLite reserves object names beginning with `sqlite_`.

No production repository, migration, customer, quote, quote-item, counter, fee, or discount table is present. SQLite is not the active persistence provider.

## Web runtime behavior

Outside Tauri, the module does not invoke the plugin. `runBootstrapCheck()` resolves to a controlled `{ ok: false, skipped: true, reason: "not-tauri-runtime" }` result. It does not install a production mock and does not create an unhandled rejection.
