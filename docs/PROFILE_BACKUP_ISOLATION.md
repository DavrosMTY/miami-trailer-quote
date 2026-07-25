# Profile backup and recovery isolation

Backup manifests include `profileId`, `appIdentifier`, `databaseFilename`, schema version, checksum and creation time. Listing filters by active identity. Validation, deletion and restore reject `backup_profile_mismatch`.

Recovery manifests include profile, identifier and database. Mismatches return `recovery_profile_mismatch`. Backups, manifests, restore staging and rollback remain below the active identifier's native root.

No cross-profile restore tool is implemented.
