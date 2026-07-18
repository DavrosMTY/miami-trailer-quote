ALTER TABLE import_runs ADD COLUMN source_version INTEGER;
ALTER TABLE import_runs ADD COLUMN status TEXT;
ALTER TABLE import_runs ADD COLUMN customers_source_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE import_runs ADD COLUMN customers_imported_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE import_runs ADD COLUMN quotes_source_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE import_runs ADD COLUMN quotes_imported_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE import_runs ADD COLUMN skipped_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE import_runs ADD COLUMN warning_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE import_runs ADD COLUMN error_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE import_runs ADD COLUMN checksum TEXT;

