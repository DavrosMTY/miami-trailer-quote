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
  const sandbox = { localStorage, console: testConsole, Math, Date, JSON, String, Number, Boolean, Array, Object, RegExp };
  sandbox.globalThis = sandbox;
  const repoFile = path.join(__dirname, '../www/services/persistence/local-storage-repository.js');
  const providerFile = path.join(__dirname, '../www/services/persistence/persistence-provider.js');
  vm.runInNewContext(fs.readFileSync(repoFile, 'utf8'), sandbox, { filename:'local-storage-repository.js' });
  vm.runInNewContext(fs.readFileSync(providerFile, 'utf8'), sandbox, { filename:'persistence-provider.js' });
  return { provider: sandbox.persistenceProvider, localStorage };
}

const sampleStore = {
  version: 1,
  customers: [{ id:'cust-1', firstName:'Ana', lastName:'Rivera', email:'ana@example.com' }],
  quotes: [{ id:'quote-1', quoteNumber:'MIA-2026-0001', status:'Draft', customer:{ id:'cust-1' }, finalTotal:1000 }],
  counters: { quoteYear: 2026, quoteSequence: 1 }
};

const tests = [
  ['empty storage returns blank store', () => {
    const { provider } = loadPersistence();
    const store = provider.store.loadStore();
    assert.strictEqual(store.customers.length, 0);
    assert.strictEqual(store.quotes.length, 0);
    assert.strictEqual(store.version, 1);
  }],
  ['existing customers and quotes are preserved', () => {
    const { provider } = loadPersistence({ [STORAGE_KEY]: JSON.stringify(sampleStore) });
    assert.strictEqual(provider.customers.listCustomers().length, 1);
    assert.strictEqual(provider.quotes.listQuotes().length, 1);
    assert.strictEqual(provider.quotes.getQuoteById('quote-1').quoteNumber, 'MIA-2026-0001');
  }],
  ['create update delete customer', () => {
    const { provider } = loadPersistence();
    assert.strictEqual(provider.customers.createCustomer({ id:'cust-2', firstName:'Ben' }).ok, true);
    assert.strictEqual(provider.customers.updateCustomer('cust-2', { lastName:'Lopez' }).ok, true);
    assert.strictEqual(provider.customers.getCustomerById('cust-2').lastName, 'Lopez');
    assert.strictEqual(provider.customers.deleteCustomer('cust-2').ok, true);
    assert.strictEqual(provider.customers.getCustomerById('cust-2'), null);
  }],
  ['create update delete quote', () => {
    const { provider } = loadPersistence();
    assert.strictEqual(provider.quotes.createQuote({ id:'quote-2', quoteNumber:'MIA-2026-0002', status:'Draft' }).ok, true);
    assert.strictEqual(provider.quotes.updateQuote('quote-2', { status:'Sent' }).ok, true);
    assert.strictEqual(provider.quotes.getQuoteById('quote-2').status, 'Sent');
    assert.strictEqual(provider.quotes.deleteQuote('quote-2').ok, true);
    assert.strictEqual(provider.quotes.getQuoteById('quote-2'), null);
  }],
  ['duplicate and search quote', () => {
    const { provider } = loadPersistence({ [STORAGE_KEY]: JSON.stringify(sampleStore) });
    const duplicated = provider.quotes.duplicateQuote('quote-1');
    assert.strictEqual(duplicated.ok, true);
    assert.strictEqual(duplicated.quote.id, undefined);
    assert.strictEqual(duplicated.quote.quoteNumber, undefined);
    assert.strictEqual(provider.quotes.searchQuotes({ query:'MIA-2026' }).length, 1);
  }],
  ['invalid JSON returns controlled blank state without overwriting raw value', () => {
    const { provider, localStorage } = loadPersistence({ [STORAGE_KEY]: 'not-json' });
    assert.strictEqual(provider.quotes.listQuotes().length, 0);
    assert.strictEqual(localStorage._data[STORAGE_KEY], 'not-json');
    assert.strictEqual(provider.store.getLastError().code, provider.errors.INVALID_JSON);
  }],
  ['missing record returns controlled error', () => {
    const { provider } = loadPersistence();
    const result = provider.quotes.updateQuote('missing', { status:'Sent' });
    assert.strictEqual(result.ok, false);
    assert.strictEqual(result.code, provider.errors.RECORD_NOT_FOUND);
  }],
  ['persistence survives repository recreation', () => {
    const storage = createMemoryStorage();
    const sandbox = { localStorage: storage, console, Math, Date, JSON, String, Number, Boolean, Array, Object, RegExp };
    sandbox.globalThis = sandbox;
    const repoFile = path.join(__dirname, '../www/services/persistence/local-storage-repository.js');
    vm.runInNewContext(fs.readFileSync(repoFile, 'utf8'), sandbox, { filename:'local-storage-repository.js' });
    const first = sandbox.createLocalStoragePersistence({ storage });
    first.customers.createCustomer({ id:'cust-3', firstName:'Carla' });
    const second = sandbox.createLocalStoragePersistence({ storage });
    assert.strictEqual(second.customers.getCustomerById('cust-3').firstName, 'Carla');
  }],
  ['old storage keys are preserved', () => {
    const { provider } = loadPersistence();
    assert.strictEqual(provider.keys.appStore, 'miami-trailer-quote-storage-v1');
    assert.strictEqual(provider.keys.theme, 'miami-trailer-quote-theme-v2');
    assert.strictEqual(provider.keys.colorPalette, 'miami-trailer-quote-color-palette-v1');
  }],
  ['settings repository reads and writes theme and palette', () => {
    const { provider } = loadPersistence();
    assert.strictEqual(provider.settings.setSetting('theme', 'dark').ok, true);
    assert.strictEqual(provider.settings.getSetting('theme'), 'dark');
    assert.strictEqual(provider.settings.setSetting('colorPalette', { preset:'custom', base:{ primary:'#000000' } }).ok, true);
    assert.strictEqual(provider.settings.getSetting('colorPalette').preset, 'custom');
  }]
];

let passed = 0;
for (const [name, run] of tests) {
  run();
  passed += 1;
  console.log(`ok - ${name}`);
}
console.log(`${passed} local storage repository tests passed`);
