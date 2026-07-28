# Technical Data Import

Commands are `technical-data:template`, `technical-data:validate`, `technical-data:import`, `technical-data:coverage`, `technical-data:conflicts`, and `technical-data:export-review`.

Validation is read-only. Import previews and validates profile, catalog IDs, source references, duplicates and conflicts, then requires confirmation. It creates a backup, writes atomically, retains a snapshot, and emits a hashed report. Inputs are limited to 5 MB and repository scope. CSV exports neutralize formula prefixes.
