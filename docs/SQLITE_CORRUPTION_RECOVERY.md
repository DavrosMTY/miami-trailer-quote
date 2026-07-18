# SQLite Corruption Recovery

Errors are normalized to safe reason codes: `sqlite_corrupt`, `checksum_invalid`, `integrity_check_failed`, `incompatible_schema`, `file_missing`, `database_locked`, `disk_full`, `permission_denied`, and `io_failed`.

- Locked/busy: bounded retry by the caller, then block the operation.
- Corrupt/malformed/checksum/integrity failure: never overwrite or delete the source; recommend a validated restore.
- Future schema: `block_startup` until a compatible app is installed.
- Disk/permission failure: keep the database untouched and require corrective user action.
- Unrecoverable restore: `manual_review_required`.

A missing production database is not opened with `create_if_missing` during restore. Startup must distinguish a new install (no database, manifests, or prior activation metadata) from loss (backup manifests or activation evidence exists) and a pending restore (rollback/temp marker exists). Loss blocks startup and recommends restore; only a genuinely new install may create an empty database.

Diagnostics contain operation/backup IDs, timestamps, schema, checksum/integrity results, safe counts, reason/status, and duration. Names, emails, phones, addresses, and quote content are prohibited.
# Recovery hardening

La inspección read-only y `integrity_check` ocurren antes del open productivo. Una base corrupta produce `corrupt_database`, bloquea escrituras y solo recomienda restore validado o revisión manual.
