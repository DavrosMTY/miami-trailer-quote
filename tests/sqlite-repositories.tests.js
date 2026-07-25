const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const read = relative => fs.readFileSync(path.join(root, relative), 'utf8');
const money = require(path.join(root, 'www/services/persistence/sqlite/sqlite-money.js'));
const migrations = require(path.join(root, 'www/services/persistence/sqlite/sqlite-migrations.js'));

let passed = 0;
function test(name, fn) {
  return Promise.resolve().then(fn).then(() => { passed += 1; console.log(`ok - ${name}`); });
}

function migrationDb(seed = [], failPattern = null) {
  const rows = seed.map(row => ({ ...row }));
  const statements = [];
  let rollbacks = 0;
  return {
    rows, statements, get rollbacks() { return rollbacks; },
    async select(query) { if (/schema_migrations/.test(query)) return rows.slice().sort((a,b) => a.version-b.version); return []; },
    async execute(query, values = []) { statements.push(query); if (failPattern?.test(query)) throw new Error('injected failure'); if (/INSERT INTO schema_migrations/.test(query)) rows.push({ version: values[0], name: values[1], checksum: values[2] }); return { rowsAffected: 1 }; },
    async transaction(work) { const before = rows.length; try { return await work(this); } catch (error) { rows.splice(before); rollbacks += 1; throw error; } }
  };
}

(async () => {
  await test('decimal money conversion', () => { assert.strictEqual(money.decimalToCents('12.34'), 1234); assert.strictEqual(money.centsToDecimal(1234), '12.34'); });
  await test('half-away money rounding', () => { assert.strictEqual(money.decimalToCents('1.005'), 101); assert.strictEqual(money.decimalToCents('-1.005'), -101); });
  await test('money null handling', () => { assert.strictEqual(money.decimalToCents(null), null); assert.strictEqual(money.centsToDecimal(null), null); });
  await test('money invalid values', () => { assert.throws(() => money.decimalToCents(NaN)); assert.throws(() => money.decimalToCents(Infinity)); assert.throws(() => money.decimalToCents('abc')); });
  await test('money safe limits', () => assert.throws(() => money.decimalToCents('900719925474099.99'), RangeError));
  await test('basis points conversion', () => { assert.strictEqual(money.percentageToBasisPoints('7.5'), 750); assert.strictEqual(money.basisPointsToPercentage(750), '7.50'); });
  await test('money round trip', () => ['0','1.01','-4.25','999.99'].forEach(value => assert.strictEqual(money.decimalToCents(money.centsToDecimal(money.decimalToCents(value))), money.decimalToCents(value))));

  await test('fresh migrations apply in order', async () => { const db = migrationDb(); const result = await migrations.applyMigrations(db); assert.deepStrictEqual(result.versions, [1,2,3]); });
  await test('already migrated database is idempotent', async () => { const seed = migrations.MIGRATIONS.map(item => ({ version:item.version,name:item.name,checksum:migrations.checksum(item) })); const db = migrationDb(seed); await migrations.applyMigrations(db); assert.strictEqual(db.statements.length, 0); });
  await test('migration checksum mismatch is rejected', async () => { const db = migrationDb([{version:1,name:'001_initial_schema.sql',checksum:'bad'}]); await assert.rejects(() => migrations.applyMigrations(db), /CHECKSUM_MISMATCH/); });
  await test('incompatible migration version is rejected', async () => { const db = migrationDb([{version:99,name:'future',checksum:'future'}]); await assert.rejects(() => migrations.applyMigrations(db), /INCOMPATIBLE/); });
  await test('failed migration rolls back', async () => { const db = migrationDb([], /CREATE TABLE IF NOT EXISTS customers/); await assert.rejects(() => migrations.applyMigrations(db), /injected/); assert.strictEqual(db.rows.length, 0); assert.strictEqual(db.rollbacks, 1); });

  await test('schema contains required tables and foreign keys', () => { const sql = read('src-tauri/migrations/001_initial_schema.sql'); for (const table of ['schema_migrations','app_metadata','settings','customers','quotes','quote_items','quote_fees','quote_discounts','quote_counters','import_runs']) assert.match(sql, new RegExp(`CREATE TABLE IF NOT EXISTS ${table}`)); assert.match(sql, /ON DELETE SET NULL/); assert.match(sql, /ON DELETE CASCADE/g); assert.match(read('src-tauri/migrations/003_import_runs_details.sql'),/customers_imported_count/); });
  await test('indexes are versioned separately', () => { const sql = read('src-tauri/migrations/002_initial_indexes.sql'); assert.match(sql, /idx_quotes_customer_created/); assert.match(sql, /idx_quote_items_quote/); });
  await test('published SQL matches embedded migrations', () => {
    const normalize = value => value.replace(/\s+/g, '').replace(/;+$/g, '');
    for (const migration of migrations.MIGRATIONS) {
      const published = read(`src-tauri/migrations/${migration.name}`).split(';').map(normalize).filter(Boolean);
      assert.deepStrictEqual(published, migration.statements.map(normalize), `${migration.name} must match its embedded runtime definition`);
    }
  });
  await test('customer repository implements contract', () => { const src = read('www/services/persistence/sqlite/sqlite-customer-repository.js'); for (const name of ['listCustomers','getCustomerById','createCustomer','updateCustomer','deleteCustomer','searchCustomers']) assert.match(src, new RegExp(`async ${name}`)); assert.match(src, /\$1/); });
  await test('quote repository implements contract', () => { const src = read('www/services/persistence/sqlite/sqlite-quote-repository.js'); for (const name of ['listQuotes','getQuoteById','createQuote','updateQuote','deleteQuote','duplicateQuote','searchQuotes','filterQuotes']) assert.match(src, new RegExp(`async ${name}`)); assert.match(src, /full_snapshot_json/); });
  await test('counter uses atomic upsert and active profile prefix', () => { const src = read('www/services/persistence/sqlite/sqlite-counter-repository.js'); assert.match(src, /ON CONFLICT\(year\).*RETURNING sequence/); assert.match(src, /appProfile\?\.quotePrefix/); assert.match(src, /\$\{prefix\}-\$\{year\}/); });
  await test('provider remains isolated', () => { const active = read('www/services/persistence/persistence-provider.js'); assert.match(active, /createAsyncLocalStorageAdapter/); assert.doesNotMatch(active, /createSqliteRepositoryProvider/); });
  await test('no native capability expansion', () => { const cap = read('src-tauri/capabilities/default.json'); assert.doesNotMatch(cap, /fs:|shell:|process:/i); });
  await test('QA database is isolated', () => { const smoke = read('scripts/tauri-sqlite-repositories-smoke.js'); assert.match(smoke, /sqlite:miami-trailer-quote-repositories-qa\.sqlite3/); assert.doesNotMatch(smoke, /sqlite:miami-trailer-quote\.sqlite3/); });
  console.log(`${passed} SQLite repository checks passed`);
})().catch(error => { console.error(error); process.exit(1); });
