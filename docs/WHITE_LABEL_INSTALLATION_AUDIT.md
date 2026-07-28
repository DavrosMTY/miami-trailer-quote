# White-label installation audit

Miami and Sample use distinct application identifiers, executable/installer names, AppData
roots and SQLite filenames. Backup, recovery and log folders are relative to the isolated
profile root.

Physical side-by-side installation, upgrade, uninstall and recovery tests remain `high` risk
until executed on clean Windows accounts. Code signing is deferred and was not added.
