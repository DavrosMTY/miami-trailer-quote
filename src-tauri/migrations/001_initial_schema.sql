PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE, checksum TEXT NOT NULL, applied_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS app_metadata (key TEXT PRIMARY KEY, value_json TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value_json TEXT NOT NULL, updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS customers (
 id TEXT PRIMARY KEY, first_name TEXT NOT NULL DEFAULT '', last_name TEXT NOT NULL DEFAULT '', business_name TEXT NOT NULL DEFAULT '',
 email TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '', address TEXT NOT NULL DEFAULT '', city TEXT NOT NULL DEFAULT '',
 state TEXT NOT NULL DEFAULT '', zip_code TEXT NOT NULL DEFAULT '', notes TEXT, status TEXT NOT NULL DEFAULT 'active',
 created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT, legacy_payload_json TEXT
);
CREATE TABLE IF NOT EXISTS quotes (
 id TEXT PRIMARY KEY, quote_number TEXT NOT NULL UNIQUE, customer_id TEXT REFERENCES customers(id) ON DELETE SET NULL,
 status TEXT NOT NULL, schema_version INTEGER NOT NULL DEFAULT 2, revision INTEGER NOT NULL DEFAULT 1 CHECK(revision >= 1),
 branch TEXT, seller TEXT, business_concept_json TEXT, trailer_configuration_json TEXT, calculation_breakdown_json TEXT,
 taxes_json TEXT, terms_json TEXT, notes TEXT, subtotal_cents INTEGER NOT NULL DEFAULT 0, discount_total_cents INTEGER NOT NULL DEFAULT 0,
 tax_total_cents INTEGER NOT NULL DEFAULT 0, grand_total_cents INTEGER NOT NULL DEFAULT 0, down_payment_cents INTEGER,
 financed_amount_cents INTEGER, balance_cents INTEGER, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
 expiration_date TEXT, accepted_at TEXT, deleted_at TEXT, full_snapshot_json TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS quote_items (
 id TEXT PRIMARY KEY, quote_id TEXT NOT NULL REFERENCES quotes(id) ON DELETE CASCADE, item_type TEXT, catalog_item_id TEXT,
 sku TEXT, name TEXT NOT NULL DEFAULT '', description TEXT, quantity INTEGER NOT NULL DEFAULT 1 CHECK(quantity >= 0),
 unit_price_cents INTEGER NOT NULL DEFAULT 0, subtotal_cents INTEGER NOT NULL DEFAULT 0,
 taxable INTEGER NOT NULL DEFAULT 1 CHECK(taxable IN (0,1)), discountable INTEGER NOT NULL DEFAULT 1 CHECK(discountable IN (0,1)),
 sort_order INTEGER NOT NULL DEFAULT 0, snapshot_json TEXT, notes TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
 UNIQUE(quote_id, sort_order)
);
CREATE TABLE IF NOT EXISTS quote_fees (
 id TEXT PRIMARY KEY, quote_id TEXT NOT NULL REFERENCES quotes(id) ON DELETE CASCADE, type TEXT, name TEXT NOT NULL DEFAULT '',
 amount_cents INTEGER, percentage_basis_points INTEGER, taxable INTEGER NOT NULL DEFAULT 0 CHECK(taxable IN (0,1)),
 reason TEXT, metadata_json TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
 CHECK(amount_cents IS NOT NULL OR percentage_basis_points IS NOT NULL)
);
CREATE TABLE IF NOT EXISTS quote_discounts (
 id TEXT PRIMARY KEY, quote_id TEXT NOT NULL REFERENCES quotes(id) ON DELETE CASCADE, type TEXT, name TEXT NOT NULL DEFAULT '',
 amount_cents INTEGER, percentage_basis_points INTEGER, taxable INTEGER NOT NULL DEFAULT 0 CHECK(taxable IN (0,1)),
 reason TEXT, metadata_json TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL,
 CHECK(amount_cents IS NOT NULL OR percentage_basis_points IS NOT NULL)
);
CREATE TABLE IF NOT EXISTS quote_counters (year INTEGER PRIMARY KEY, sequence INTEGER NOT NULL CHECK(sequence >= 0), updated_at TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS import_runs (
 id TEXT PRIMARY KEY, source_type TEXT NOT NULL, source_fingerprint TEXT NOT NULL, state TEXT NOT NULL,
 started_at TEXT NOT NULL, completed_at TEXT, report_json TEXT, error_code TEXT, UNIQUE(source_type, source_fingerprint)
);
