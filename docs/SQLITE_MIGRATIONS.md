# SQLite Migrations

Date: 2026-07-18 — Phase 3D.3

The versioned sources are `src-tauri/migrations/001_initial_schema.sql` and `002_initial_indexes.sql`. Runtime definitions are embedded in `sqlite-migrations.js` because the unbundled frontend cannot load files outside `www`.

Migrations run in ascending numeric order through the native `sqlite_transaction` boundary. Each successful migration records version, filename, deterministic FNV-1a checksum, and UTC timestamp in `schema_migrations`. Existing rows are verified before new work. Changed checksums and versions newer than the current reader are rejected. A failed batch is rolled back and receives no migration row.

Published migration files and matching embedded definitions are append-only. Later schema changes require a new sequential file and definition.

Version 1 creates `schema_migrations`, `app_metadata`, `settings`, `customers`, `quotes`, `quote_items`, `quote_fees`, `quote_discounts`, `quote_counters`, and `import_runs`. Version 2 creates query-driven indexes.
