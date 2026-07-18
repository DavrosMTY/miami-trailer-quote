# SQLite Restore Process

Restore is coordinated by the service and Rust boundary:

1. Acquire the bounded operation lock and reject new writes.
2. Create a `pre_restore` snapshot.
3. Validate file presence, size, SHA-256, SQLite open, schema version, and `PRAGMA integrity_check`.
4. Remove and close the managed SQLx pool.
5. Move the current database to a rollback file and copy the validated backup to a temporary file.
6. Atomically rename the temporary file to the production filename.
7. Reopen without `create_if_missing`, rerun integrity validation, and register the pool.
8. Record the restored timestamp; normal provider initialization applies compatible pending migrations.
9. Release the lock in `finally`/RAII.

If replacement or verification fails, the rollback file is restored. A failure that cannot guarantee consistency returns `manual_review_required`; the app must not silently use localStorage.
# Missing-database restore

Cuando el archivo fuente no existe, restore no intenta crear `pre_restore`. La recuperación automática solo es elegible con política explícita y todas las verificaciones descritas en `SQLITE_MISSING_DATABASE_RECOVERY.md`.
