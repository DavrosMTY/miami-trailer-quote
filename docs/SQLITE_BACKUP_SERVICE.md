# SQLite Backup Service

The desktop app uses a narrow Rust boundary and `VACUUM INTO` to create a transactionally consistent standalone SQLite image. This is safe with WAL because SQLite reads a coherent snapshot; `-wal` and `-shm` files are never copied. The frontend cannot supply a path: only `sqlite:<approved-name>.sqlite3` and opaque backup IDs are accepted.

Backups live under Tauri's application config directory in `backups/`; QA uses `backups-qa/` and `sqlite:miami-trailer-quote-backup-qa.sqlite3`. Names contain UTC timestamp, schema version, type, and an eight-character random identifier. Types are `pre_migration`, `pre_import`, `manual`, `scheduled`, `pre_restore`, and `recovery_snapshot`.

Each JSON manifest records ID, filename, UTC creation time, type, schema/app versions, byte size, SHA-256, source database alias, status, safe reason code, restored time, and restore-point flag. Manifests deliberately contain no quote/customer content. A separate manifest is used instead of `backup_records` so restoring an older database cannot erase or rewind the backup catalog.

`sqlite-backup-service.js` exposes `createBackup`, `listBackups`, `validateBackup`, `restoreBackup`, `deleteBackup`, `applyRetentionPolicy`, and `getBackupDiagnostics`. Tauri capabilities add no filesystem, shell, process, or network permission.

Runtime PRAGMAs remain controlled by SQLite: foreign keys are enabled on open; backup validation uses a read-only one-connection pool. Lock/busy errors are classified and never retried indefinitely.
