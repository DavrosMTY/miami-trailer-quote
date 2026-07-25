const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.resolve(__dirname, '..');
const read = relative => fs.readFileSync(path.join(root, relative), 'utf8');

const packageJson = JSON.parse(read('package.json'));
assert.strictEqual(packageJson.dependencies['@tauri-apps/plugin-sql'], '^2.4.0', 'official JS SQL plugin should be installed');

const cargo = read('src-tauri/Cargo.toml');
assert.match(cargo, /tauri-plugin-sql\s*=\s*\{[^}]*version\s*=\s*"2\.4\.0"[^}]*features\s*=\s*\["sqlite"\]/, 'Rust SQL plugin should enable only sqlite');

const rust = read('src-tauri/src/lib.rs');
assert.match(rust, /tauri_plugin_sql::Builder::default\(\)\.build\(\)/, 'Rust builder should register SQL plugin');

const capability = JSON.parse(read('src-tauri/capabilities/default.json'));
assert.deepStrictEqual(capability.windows, ['main'], 'SQL capability should apply only to main');
assert.ok(capability.permissions.includes('sql:default'), 'SQL default permission should be granted');
assert.ok(capability.permissions.includes('sql:allow-execute'), 'SQL execute permission should be granted');
assert.ok(!JSON.stringify(capability).match(/fs:|shell:|process:/i), 'no filesystem, shell, or process permission should be granted');

const bootstrap = read('www/services/persistence/sqlite-bootstrap.js');
assert.match(bootstrap, /appProfile\?\.databaseFilename/, 'bootstrap should obtain the approved relative SQLite filename from the active profile');
assert.ok(!bootstrap.match(/file:\/\/|[A-Z]:\\|appDataDir\s*\(/i), 'bootstrap should not construct an absolute database path');
assert.match(bootstrap, /INSERT INTO[\s\S]*VALUES \(\$1, \$2, \$3\)/, 'INSERT should use bound parameters');
assert.match(bootstrap, /DELETE FROM[\s\S]*WHERE id = \$1/, 'DELETE should use a bound parameter');

const provider = read('www/services/persistence/persistence-provider.js');
assert.match(provider, /createAsyncLocalStorageAdapter\(options\)/, 'active provider should remain the async LocalStorage adapter');

const sandbox = { console, Promise, Date, appProfile:{databaseFilename:'miami-trailer-quote.sqlite3'}, globalThis: null };
sandbox.globalThis = sandbox;
vm.createContext(sandbox);
vm.runInContext(bootstrap, sandbox);
assert.strictEqual(sandbox.sqliteBootstrap.isTauriRuntime(), false, 'Node runtime should not be detected as Tauri');
sandbox.sqliteBootstrap.runBootstrapCheck().then(result => {
  assert.deepStrictEqual(JSON.parse(JSON.stringify(result)), {
    ok: false,
    skipped: true,
    reason: 'not-tauri-runtime',
    databaseUrl: 'sqlite:miami-trailer-quote.sqlite3',
    providerType: null
  });
  console.log('8 SQLite bootstrap checks passed');
}).catch(error => {
  console.error(error);
  process.exitCode = 1;
});
