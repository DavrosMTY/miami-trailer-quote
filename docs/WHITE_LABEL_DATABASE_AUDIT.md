# White-label database audit

The SQLite audit verifies static controls for foreign keys, ordered migrations, migration
checksums, quote counters, full snapshots, pre-migration backups, missing-database handling
and corruption/recovery policy. Rust commands retain profile-scoped backup and recovery paths.

Production readiness still requires integrity and foreign-key checks against the installed
database for the exact release artifact. Restore ownership must match the active profile.
