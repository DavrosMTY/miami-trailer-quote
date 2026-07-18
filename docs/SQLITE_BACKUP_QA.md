# SQLite Backup QA

Unit coverage is in `tests/sqlite-backup-service.tests.js`. Desktop coverage is `app:smoke:sqlite-backup:dev` and `app:smoke:sqlite-backup:release`.

The smoke uses only `sqlite:miami-trailer-quote-backup-qa.sqlite3` and `backups-qa/`. It creates QA state, takes a manual backup, changes state, restores, verifies SHA-256/integrity and prior state, confirms `pre_restore`, exercises retention, checks diagnostics, closes/reopens through the restored pool, and removes identified QA rows and backup artifacts. It also fails on browser console errors or failed resources.

Required validation order: full npm tests; general dev smoke; active-provider dev smoke; backup dev smoke; build; general release smoke; active-provider release smoke; backup release smoke; and `cargo check` when Rust changes.
