const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const path = require('path');

function createMemoryStorage(seed) {
  const data = { ...(seed || {}) };
  return {
    getItem(key) { return Object.prototype.hasOwnProperty.call(data, key) ? data[key] : null; },
    setItem(key, value) { data[key] = String(value); },
    removeItem(key) { delete data[key]; },
    _data: data
  };
}

function loadServices(seed) {
  const localStorage = createMemoryStorage(seed);
  const testConsole = { ...console, warn() {} };
  const sandbox = { localStorage, console: testConsole, Math, Date, JSON, String, Number, Boolean, Array, Object, RegExp, Promise };
  sandbox.globalThis = sandbox;
  [
    '../www/services/persistence/local-storage-repository.js',
    '../www/services/persistence/async-local-storage-adapter.js',
    '../www/services/persistence/persistence-provider.js',
    '../www/services/quote-domain-model-v2.js',
    '../www/services/customer-quote-service.js'
  ].forEach(file => vm.runInNewContext(fs.readFileSync(path.join(__dirname, file), 'utf8'), sandbox, { filename:path.basename(file) }));
  return { customerService: sandbox.customerService, quoteService: sandbox.quoteService, localStorage };
}

function baseQuote(overrides = {}) {
  return {
    customer: { firstName:'Ana', lastName:'Rivera', businessName:'Ana Foods', email:'ana@example.com', phone:'3055551212', zipCode:'33101', numberOfWorkers:2 },
    seller: 'Sales User',
    branch: 'MIA',
    calculationBreakdown: { finalTotal: 1000, downPayment: 200, remainingBalance: 800 },
    finalTotal: 1000,
    downPayment: 200,
    remainingBalance: 800,
    ...overrides
  };
}

const tests = [
  ['unique quote number generation', async () => {
    const { quoteService } = loadServices();
    const a = await quoteService.generateQuoteNumber();
    const b = await quoteService.generateQuoteNumber();
    assert.match(a, /^MIA-\d{4}-0001$/);
    assert.match(b, /^MIA-\d{4}-0002$/);
    assert.notStrictEqual(a, b);
  }],
  ['quote creation', async () => {
    const { quoteService } = loadServices();
    const result = await quoteService.save(baseQuote(), { mode:'Draft' });
    assert.strictEqual(result.ok, true);
    assert.strictEqual(result.quote.schemaVersion, 2);
    assert.strictEqual(result.quote.domainModel.schemaVersion, 2);
    assert.strictEqual((await quoteService.list()).length, 1);
  }],
  ['quote update', async () => {
    const { quoteService } = loadServices();
    const created = (await quoteService.save(baseQuote(), { mode:'Draft' })).quote;
    const updated = await quoteService.update(created.id, { status:'Sent', finalTotal:1500 });
    assert.strictEqual(updated.ok, true);
    assert.strictEqual((await quoteService.getById(created.id)).status, 'Sent');
    assert.strictEqual((await quoteService.getById(created.id)).finalTotal, 1500);
  }],
  ['quote duplication', async () => {
    const { quoteService } = loadServices();
    const created = (await quoteService.save(baseQuote(), { mode:'Draft' })).quote;
    const duplicated = await quoteService.duplicate(created.id);
    assert.strictEqual(duplicated.ok, true);
    assert.notStrictEqual(duplicated.quote.id, created.id);
    assert.notStrictEqual(duplicated.quote.quoteNumber, created.quoteNumber);
    assert.strictEqual((await quoteService.list()).length, 2);
  }],
  ['quote deletion', async () => {
    const { quoteService } = loadServices();
    const created = (await quoteService.save(baseQuote(), { mode:'Draft' })).quote;
    assert.strictEqual((await quoteService.delete(created.id)).ok, true);
    assert.strictEqual((await quoteService.list()).length, 0);
  }],
  ['filters by status and search', async () => {
    const { quoteService } = loadServices();
    await quoteService.save(baseQuote({ status:'Draft' }), { mode:'Draft' });
    await quoteService.save(baseQuote({ customer:{ ...baseQuote().customer, firstName:'Ben', businessName:'Coffee Cart' }, status:'Sent' }), { mode:'Sent' });
    assert.strictEqual((await quoteService.list({ status:'Sent' })).length, 1);
    assert.strictEqual((await quoteService.list({ query:'coffee' })).length, 1);
  }],
  ['customer validations', async () => {
    const { customerService } = loadServices();
    const invalid = customerService.validate({ email:'bad', phone:'12', zipCode:'abc', numberOfWorkers:-1 }, { mode:'send' });
    assert.strictEqual(invalid.ok, false);
    assert.ok(invalid.errors.email);
    assert.ok(invalid.errors.phone);
    assert.ok(invalid.errors.zipCode);
    assert.ok(invalid.errors.numberOfWorkers);
  }],
  ['invalid stored data recovery', async () => {
    const { quoteService } = loadServices({ 'miami-trailer-quote-storage-v1':'not-json' });
    assert.strictEqual((await quoteService.list()).length, 0);
    assert.strictEqual((await quoteService.save(baseQuote(), { mode:'Draft' })).ok, true);
  }]
];

(async () => {
  let passed = 0;
  for (const [name, run] of tests) {
    await run();
    passed += 1;
    console.log(`ok - ${name}`);
  }
  console.log(`${passed} customer and quote service tests passed`);
})().catch(error => {
  console.error(error.stack || error.message);
  process.exit(1);
});
