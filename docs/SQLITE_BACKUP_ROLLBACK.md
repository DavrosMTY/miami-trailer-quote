# SQLite Backup, Rollback, and Recovery

Date: 2026-07-18  
Design only; no filesystem operations are implemented.

## Backup set

Before every SQL schema migration and before first LocalStorage import, create a consistent backup set in an application-controlled backup subdirectory beneath the user's app-data directory:

- SQLite consistent copy made through SQLite backup API or a closed/checkpointed database, never a casual copy of a live WAL database;
- raw snapshots of the three import keys (and legacy theme key if present), stored in a protected envelope;
- manifest with timestamp UTC, application version, schema version, database ID, source-key hashes and lengths, file hashes, reason, and backup format version;
- no customer fields in filenames or routine logs.

Suggested retention: last 5 pre-change backup sets and at least 30 days, subject to human approval and available disk. Never delete the only known-good backup. Pruning occurs only after validating a newer backup.

## SQL migration failure

1. Roll back the current migration transaction.
2. Stop provider initialization and business writes.
3. Verify whether the pre-migration database remains internally consistent.
4. If it does not, close all connections and restore the verified backup as an atomic replace using a staged file in the same directory.
5. Reopen read-only first, validate schema version, hashes/integrity, and expected database ID.
6. Enter `migration_required` or safe legacy fallback; do not retry in a startup loop.

## Import failure/incomplete import

Because business inserts and activation are one transaction, a failed import normally leaves no imported rows. Record the controlled failure after rollback and keep LocalStorage active. If failure occurs after a committed import but before activation verification, treat SQLite as recovery-only, compare activation/import markers, and either finish the verified activation or restore the pre-import database. Do not merge partial stores.

## Rollback after activation

Automatic fallback to LocalStorage is allowed only when no SQLite-only business write has occurred since the imported snapshot. Track a durable cutover/write epoch in `app_metadata`. Once SQLite has accepted a business write, LocalStorage is stale; fallback must be read-only recovery with explicit restore/export, never silent write activation.

Rollback choices:

- Before cutover: remain on LocalStorage and delete/quarantine only the failed new database after evidence capture.
- At cutover with no later writes: restore pre-import DB and set LocalStorage active.
- After SQLite-only writes: restore the newest verified SQLite backup and replay approved recovery steps, or open read-only and export. Do not revert to LocalStorage.

## Loop protection

Persist attempt count, last failure code, source fingerprint, schema target, and next eligible retry/application version outside the rolled-back transaction. The same failure/fingerprint is attempted at most once automatically per app version. Subsequent startup enters a stable recovery state with user-visible guidance. Manual retry requires a new backup and explicit action.

## Recovery validation

A restored database is accepted only after file hash/manifest validation, SQLite integrity check, foreign-key check, supported schema check, migration checksum check, database ID match, and a read-only repository contract probe. Backup restoration itself must never overwrite the only backup; preserve the failed database under a quarantined opaque name until retention cleanup.

## Security

Backups contain customer data and receive the same confidentiality as the live database. Use app-controlled paths only, avoid world-readable ACL changes, never upload automatically, redact logs, and consider platform encryption/explicit encrypted export as a later approved requirement. “Delete on uninstall” is not a security guarantee.
# Implemented backup rollback

Phase SQLite 3D.6 supersedes file-copy proposals with the `VACUUM INTO` and atomic restore design documented in `SQLITE_BACKUP_SERVICE.md` and `SQLITE_RESTORE_PROCESS.md`. localStorage remains read-only fallback data and is never modified or used as a silent restore target.
