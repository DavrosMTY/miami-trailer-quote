(function (root) {
  'use strict';
  const MIGRATIONS = Object.freeze([
    { version: 1, name: '001_initial_schema.sql', statements: [
      'PRAGMA foreign_keys = ON',
      'CREATE TABLE IF NOT EXISTS schema_migrations (version INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE, checksum TEXT NOT NULL, applied_at TEXT NOT NULL)',
      'CREATE TABLE IF NOT EXISTS app_metadata (key TEXT PRIMARY KEY, value_json TEXT NOT NULL, updated_at TEXT NOT NULL)',
      'CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value_json TEXT NOT NULL, updated_at TEXT NOT NULL)',
      "CREATE TABLE IF NOT EXISTS customers (id TEXT PRIMARY KEY, first_name TEXT NOT NULL DEFAULT '', last_name TEXT NOT NULL DEFAULT '', business_name TEXT NOT NULL DEFAULT '', email TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '', address TEXT NOT NULL DEFAULT '', city TEXT NOT NULL DEFAULT '', state TEXT NOT NULL DEFAULT '', zip_code TEXT NOT NULL DEFAULT '', notes TEXT, status TEXT NOT NULL DEFAULT 'active', created_at TEXT NOT NULL, updated_at TEXT NOT NULL, deleted_at TEXT, legacy_payload_json TEXT)",
      'CREATE TABLE IF NOT EXISTS quotes (id TEXT PRIMARY KEY, quote_number TEXT NOT NULL UNIQUE, customer_id TEXT REFERENCES customers(id) ON DELETE SET NULL, status TEXT NOT NULL, schema_version INTEGER NOT NULL DEFAULT 2, revision INTEGER NOT NULL DEFAULT 1 CHECK(revision >= 1), branch TEXT, seller TEXT, business_concept_json TEXT, trailer_configuration_json TEXT, calculation_breakdown_json TEXT, taxes_json TEXT, terms_json TEXT, notes TEXT, subtotal_cents INTEGER NOT NULL DEFAULT 0, discount_total_cents INTEGER NOT NULL DEFAULT 0, tax_total_cents INTEGER NOT NULL DEFAULT 0, grand_total_cents INTEGER NOT NULL DEFAULT 0, down_payment_cents INTEGER, financed_amount_cents INTEGER, balance_cents INTEGER, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, expiration_date TEXT, accepted_at TEXT, deleted_at TEXT, full_snapshot_json TEXT NOT NULL)',
      "CREATE TABLE IF NOT EXISTS quote_items (id TEXT PRIMARY KEY, quote_id TEXT NOT NULL REFERENCES quotes(id) ON DELETE CASCADE, item_type TEXT, catalog_item_id TEXT, sku TEXT, name TEXT NOT NULL DEFAULT '', description TEXT, quantity INTEGER NOT NULL DEFAULT 1 CHECK(quantity >= 0), unit_price_cents INTEGER NOT NULL DEFAULT 0, subtotal_cents INTEGER NOT NULL DEFAULT 0, taxable INTEGER NOT NULL DEFAULT 1 CHECK(taxable IN (0,1)), discountable INTEGER NOT NULL DEFAULT 1 CHECK(discountable IN (0,1)), sort_order INTEGER NOT NULL DEFAULT 0, snapshot_json TEXT, notes TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, UNIQUE(quote_id, sort_order))",
      "CREATE TABLE IF NOT EXISTS quote_fees (id TEXT PRIMARY KEY, quote_id TEXT NOT NULL REFERENCES quotes(id) ON DELETE CASCADE, type TEXT, name TEXT NOT NULL DEFAULT '', amount_cents INTEGER, percentage_basis_points INTEGER, taxable INTEGER NOT NULL DEFAULT 0 CHECK(taxable IN (0,1)), reason TEXT, metadata_json TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, CHECK(amount_cents IS NOT NULL OR percentage_basis_points IS NOT NULL))",
      "CREATE TABLE IF NOT EXISTS quote_discounts (id TEXT PRIMARY KEY, quote_id TEXT NOT NULL REFERENCES quotes(id) ON DELETE CASCADE, type TEXT, name TEXT NOT NULL DEFAULT '', amount_cents INTEGER, percentage_basis_points INTEGER, taxable INTEGER NOT NULL DEFAULT 0 CHECK(taxable IN (0,1)), reason TEXT, metadata_json TEXT, created_at TEXT NOT NULL, updated_at TEXT NOT NULL, CHECK(amount_cents IS NOT NULL OR percentage_basis_points IS NOT NULL))",
      'CREATE TABLE IF NOT EXISTS quote_counters (year INTEGER PRIMARY KEY, sequence INTEGER NOT NULL CHECK(sequence >= 0), updated_at TEXT NOT NULL)',
      'CREATE TABLE IF NOT EXISTS import_runs (id TEXT PRIMARY KEY, source_type TEXT NOT NULL, source_fingerprint TEXT NOT NULL, state TEXT NOT NULL, started_at TEXT NOT NULL, completed_at TEXT, report_json TEXT, error_code TEXT, UNIQUE(source_type, source_fingerprint))'
    ]},
    { version: 2, name: '002_initial_indexes.sql', statements: [
      'CREATE INDEX IF NOT EXISTS idx_customers_business_name ON customers(business_name COLLATE NOCASE)',
      'CREATE INDEX IF NOT EXISTS idx_customers_email ON customers(email COLLATE NOCASE)',
      'CREATE INDEX IF NOT EXISTS idx_customers_phone ON customers(phone)',
      'CREATE INDEX IF NOT EXISTS idx_quotes_customer_created ON quotes(customer_id, created_at DESC)',
      'CREATE INDEX IF NOT EXISTS idx_quotes_status_updated ON quotes(status, updated_at DESC)',
      'CREATE INDEX IF NOT EXISTS idx_quotes_created ON quotes(created_at DESC)',
      'CREATE INDEX IF NOT EXISTS idx_quote_items_quote ON quote_items(quote_id, sort_order)',
      'CREATE INDEX IF NOT EXISTS idx_quote_fees_quote ON quote_fees(quote_id)',
      'CREATE INDEX IF NOT EXISTS idx_quote_discounts_quote ON quote_discounts(quote_id)',
      'CREATE INDEX IF NOT EXISTS idx_import_runs_state ON import_runs(state)'
    ]},
    { version: 3, name: '003_import_runs_details.sql', statements: [
      'ALTER TABLE import_runs ADD COLUMN source_version INTEGER',
      'ALTER TABLE import_runs ADD COLUMN status TEXT',
      'ALTER TABLE import_runs ADD COLUMN customers_source_count INTEGER NOT NULL DEFAULT 0',
      'ALTER TABLE import_runs ADD COLUMN customers_imported_count INTEGER NOT NULL DEFAULT 0',
      'ALTER TABLE import_runs ADD COLUMN quotes_source_count INTEGER NOT NULL DEFAULT 0',
      'ALTER TABLE import_runs ADD COLUMN quotes_imported_count INTEGER NOT NULL DEFAULT 0',
      'ALTER TABLE import_runs ADD COLUMN skipped_count INTEGER NOT NULL DEFAULT 0',
      'ALTER TABLE import_runs ADD COLUMN warning_count INTEGER NOT NULL DEFAULT 0',
      'ALTER TABLE import_runs ADD COLUMN error_count INTEGER NOT NULL DEFAULT 0',
      'ALTER TABLE import_runs ADD COLUMN checksum TEXT'
    ]}
  ]);
  function checksum(migration) {
    let hash = 2166136261;
    const source = `${migration.version}:${migration.name}:${migration.statements.join(';')}`;
    for (let index = 0; index < source.length; index += 1) {
      hash ^= source.charCodeAt(index);
      hash = Math.imul(hash, 16777619) >>> 0;
    }
    return `fnv1a32:${hash.toString(16).padStart(8, '0')}`;
  }
  async function appliedRows(db) {
    try { return await db.select('SELECT version, name, checksum FROM schema_migrations ORDER BY version'); }
    catch (error) { if (/no such table/i.test(String(error))) return []; throw error; }
  }
  async function applyMigrations(db, migrations = MIGRATIONS) {
    const applied = await appliedRows(db);
    const maxKnown = Math.max(...migrations.map(item => item.version));
    if (applied.some(item => item.version > maxKnown)) throw new Error('INCOMPATIBLE_SCHEMA_VERSION');
    for (const row of applied) {
      const expected = migrations.find(item => item.version === row.version);
      if (!expected || row.name !== expected.name || row.checksum !== checksum(expected)) throw new Error(`MIGRATION_CHECKSUM_MISMATCH:${row.version}`);
    }
    const pending = migrations.filter(item => !applied.some(row => row.version === item.version)).sort((a, b) => a.version - b.version);
    if (applied.length && pending.length && db.backupService) await db.backupService.createBackup({ type: 'pre_migration', reason: 'schema_upgrade' });
    for (const migration of pending) {
      await db.transaction(async tx => {
        for (const statement of migration.statements) await tx.execute(statement);
        await tx.execute('INSERT INTO schema_migrations (version, name, checksum, applied_at) VALUES ($1, $2, $3, $4)', [migration.version, migration.name, checksum(migration), new Date().toISOString()]);
      });
    }
    return { ok: true, versions: (await appliedRows(db)).map(row => row.version) };
  }
  root.sqliteMigrations = Object.freeze({ MIGRATIONS, checksum, applyMigrations });
  if (typeof module !== 'undefined' && module.exports) module.exports = root.sqliteMigrations;
})(typeof window !== 'undefined' ? window : globalThis);
