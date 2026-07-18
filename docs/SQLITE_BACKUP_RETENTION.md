# SQLite Backup Retention

The initial policy retains the newest five automatic backups (`pre_migration`, `pre_import`, `scheduled`, `pre_restore`, `recovery_snapshot`). Manual backups remain until explicit deletion. The newest valid backup and every `restore_point` are protected. Retention refuses to overlap another operation.

The service accepts an internal `keepAutomatic` override for future configuration, but no settings UI is included. Retention runs after controlled backup workflows, never after each quote save.
