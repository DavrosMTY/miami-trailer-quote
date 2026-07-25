const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const STORAGE_KEY = 'miami-trailer-quote-storage-v1';

function createMemoryStorage(seed) {
  const data = { ...(seed || {}) };
  return {
    getItem(key) { return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null; },
    setItem(key, value) { data[key] = String(value); },
    removeItem(key) { delete data[key]; },
    _data: data
  };
}

function loadPersistence(seed) {
  const localStorage = createMemoryStorage(seed);
  const testConsole = { ...console, warn() {} };
  const sandbox = { localStorage, console: testConsole, Math, Date, JSON, String, Number, Boolean, Array, Object, RegExp, Promise };
  sandbox.globalThis = sandbox;
  [
    '../www/services/persistence/local-storage-repository.js',
    '../www/services/persistence/async-local-storage-adapter.js',
    '../www/services/persistence/persistence-provider.js'
  ].forEach(file => vm.runInNewContext(fs.readFileSync(path.join(__dirname, file), 'utf8'), sandbox, { filename:path.basename(file) }));
  return { provider: sandbox.persistenceProvider, localStorage, sandbox };
}

const sampleStore = {
  version: 1,
  customers: [{ id:'cust-1', firstName:'Ana', lastName:'Rivera', email:'ana@example.com' }],
  quotes: [{ id:'quote-1', quoteNumber:'MIA-2026-0001', status:'Draft', customer:{ id:'cust-1' }, finalTotal:1000 }],
  counters: { quoteYear: 2026, quoteSequence: 1 }
};

const tests = [
  ['provider exposes async metadata', async () => {
    const { provider } = loadPersistence();
    assert.strictEqual(provider.type, 'localStorage');
    assert.strictEqual(provider.isAsync, true);
    assert.strictEqual(provider.providerType, 'async-localStorage-adapter');
  }],
  ['empty storage returns blank store', async () => {
    const { provider } = loadPersistence();
    const store = await provider.store.loadStore();
    assert.strictEqual(store.customers.length, 0);
    assert.strictEqual(store.quotes.length, 0);
    assert.strictEqual(store.version, 1);
  }],
  ['existing customers and quotes are preserved', async () => {
    const { provider } = loadPersistence({ [STORAGE_KEY]: JSON.stringify(sampleStore) });
    assert.strictEqual((await provider.customers.listCustomers()).length, 1);
    assert.strictEqual((await provider.quotes.listQuotes()).length, 1);
    assert.strictEqual((await provider.quotes.getQuoteById('quote-1')).quoteNumber, 'MIA-2026-0001');
  }],
  ['create update delete customer', async () => {
    const { provider } = loadPersistence();
    assert.strictEqual((await provider.customers.createCustomer({ id:'cust-2', firstName:'Ben' })).ok, true);
    assert.strictEqual((await provider.customers.updateCustomer('cust-2', { lastName:'Lopez' })).ok, true);
    assert.strictEqual((await provider.customers.getCustomerById('cust-2')).lastName, 'Lopez');
    assert.strictEqual((await provider.customers.deleteCustomer('cust-2')).ok, true);
    assert.strictEqual(await provider.customers.getCustomerById('cust-2'), null);
  }],
  ['create update delete quote', async () => {
    const { provider } = loadPersistence();
    assert.strictEqual((await provider.quotes.createQuote({ id:'quote-2', quoteNumber:'MIA-2026-0002', status:'Draft' })).ok, true);
    assert.strictEqual((await provider.quotes.updateQuote('quote-2', { status:'Sent' })).ok, true);
    assert.strictEqual((await provider.quotes.getQuoteById('quote-2')).status, 'Sent');
    assert.strictEqual((await provider.quotes.deleteQuote('quote-2')).ok, true);
    assert.strictEqual(await provider.quotes.getQuoteById('quote-2'), null);
  }],
  ['duplicate and search quote', async () => {
    const { provider } = loadPersistence({ [STORAGE_KEY]: JSON.stringify(sampleStore) });
    const duplicated = await provider.quotes.duplicateQuote('quote-1');
    assert.strictEqual(duplicated.ok, true);
    assert.strictEqual(duplicated.quote.id, undefined);
    assert.strictEqual(duplicated.quote.quoteNumber, undefined);
    assert.strictEqual((await provider.quotes.searchQuotes({ query:'MIA-2026' })).length, 1);
  }],
  ['invalid JSON returns controlled blank state without overwriting raw value', async () => {
    const { provider, localStorage } = loadPersistence({ [STORAGE_KEY]: 'not-json' });
    assert.strictEqual((await provider.quotes.listQuotes()).length, 0);
    assert.strictEqual(localStorage._data[STORAGE_KEY], 'not-json');
    assert.strictEqual((await provider.store.getLastError()).code, provider.errors.INVALID_JSON);
  }],
  ['missing record returns controlled error', async () => {
    const { provider } = loadPersistence();
    const result = await provider.quotes.updateQuote('missing', { status:'Sent' });
    assert.strictEqual(result.ok, false);
    assert.strictEqual(result.code, provider.errors.RECORD_NOT_FOUND);
  }],
  ['persistence survives adapter recreation', async () => {
    const storage = createMemoryStorage();
    const { sandbox } = loadPersistence();
    const first = sandbox.createAsyncLocalStorageAdapter({ storage });
    await first.customers.createCustomer({ id:'cust-3', firstName:'Carla' });
    const second = sandbox.createAsyncLocalStorageAdapter({ storage });
    assert.strictEqual((await second.customers.getCustomerById('cust-3')).firstName, 'Carla');
  }],
  ['old storage keys are preserved', async () => {
    const { provider } = loadPersistence();
    assert.strictEqual(provider.keys.appStore, 'miami-trailer-quote-storage-v1');
    assert.strictEqual(provider.keys.theme, 'miami-trailer-quote-theme-v2');
    assert.strictEqual(provider.keys.colorPalette, 'miami-trailer-quote-color-palette-v1');
  }],
  ['settings repository reads and writes theme and palette', async () => {
    const { provider } = loadPersistence();
    assert.strictEqual((await provider.settings.setSetting('theme', 'dark')).ok, true);
    assert.strictEqual(await provider.settings.getSetting('theme'), 'dark');
    assert.strictEqual((await provider.settings.setSetting('colorPalette', { preset:'custom', base:{ primary:'#000000' } })).ok, true);
    assert.strictEqual((await provider.settings.getSetting('colorPalette')).preset, 'custom');
  }]
];

(async () => {
  let passed = 0;
  for (const [name, run] of tests) {
    await run();
    passed += 1;
    console.log(`ok - ${name}`);
  }
  console.log(`${passed} async local storage repository tests passed`);
})().catch(error => {
  console.error(error.stack || error.message);
  process.exit(1);
});
