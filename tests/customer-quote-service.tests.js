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
  const sandbox = { localStorage, console: testConsole, Math, Date, JSON, String, Number, Boolean, Array, Object, RegExp };
  sandbox.globalThis = sandbox;
  const persistenceFile = path.join(__dirname, '../www/services/persistence/local-storage-repository.js');
  const providerFile = path.join(__dirname, '../www/services/persistence/persistence-provider.js');
  const domainFile = path.join(__dirname, '../www/services/quote-domain-model-v2.js');
  const file = path.join(__dirname, '../www/services/customer-quote-service.js');
  vm.runInNewContext(fs.readFileSync(persistenceFile, 'utf8'), sandbox, { filename:'local-storage-repository.js' });
  vm.runInNewContext(fs.readFileSync(providerFile, 'utf8'), sandbox, { filename:'persistence-provider.js' });
  vm.runInNewContext(fs.readFileSync(domainFile, 'utf8'), sandbox, { filename:'quote-domain-model-v2.js' });
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), sandbox, { filename:'customer-quote-service.js' });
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
  ['unique quote number generation', () => {
    const { quoteService } = loadServices();
    const a = quoteService.generateQuoteNumber();
    const b = quoteService.generateQuoteNumber();
    assert.match(a, /^MIA-\d{4}-0001$/);
    assert.match(b, /^MIA-\d{4}-0002$/);
    assert.notStrictEqual(a, b);
  }],
  ['quote creation', () => {
    const { quoteService } = loadServices();
    const result = quoteService.save(baseQuote(), { mode:'Draft' });
    assert.strictEqual(result.ok, true);
    assert.strictEqual(result.quote.schemaVersion, 2);
    assert.strictEqual(result.quote.domainModel.schemaVersion, 2);
    assert.strictEqual(quoteService.list().length, 1);
  }],
  ['quote update', () => {
    const { quoteService } = loadServices();
    const created = quoteService.save(baseQuote(), { mode:'Draft' }).quote;
    const updated = quoteService.update(created.id, { status:'Sent', finalTotal:1500 });
    assert.strictEqual(updated.ok, true);
    assert.strictEqual(quoteService.getById(created.id).status, 'Sent');
    assert.strictEqual(quoteService.getById(created.id).finalTotal, 1500);
  }],
  ['quote duplication', () => {
    const { quoteService } = loadServices();
    const created = quoteService.save(baseQuote(), { mode:'Draft' }).quote;
    const duplicated = quoteService.duplicate(created.id);
    assert.strictEqual(duplicated.ok, true);
    assert.notStrictEqual(duplicated.quote.id, created.id);
    assert.notStrictEqual(duplicated.quote.quoteNumber, created.quoteNumber);
    assert.strictEqual(quoteService.list().length, 2);
  }],
  ['quote deletion', () => {
    const { quoteService } = loadServices();
    const created = quoteService.save(baseQuote(), { mode:'Draft' }).quote;
    assert.strictEqual(quoteService.delete(created.id).ok, true);
    assert.strictEqual(quoteService.list().length, 0);
  }],
  ['filters by status and search', () => {
    const { quoteService } = loadServices();
    quoteService.save(baseQuote({ status:'Draft' }), { mode:'Draft' });
    quoteService.save(baseQuote({ customer:{ ...baseQuote().customer, firstName:'Ben', businessName:'Coffee Cart' }, status:'Sent' }), { mode:'Sent' });
    assert.strictEqual(quoteService.list({ status:'Sent' }).length, 1);
    assert.strictEqual(quoteService.list({ query:'coffee' }).length, 1);
  }],
  ['customer validations', () => {
    const { customerService } = loadServices();
    const invalid = customerService.validate({ email:'bad', phone:'12', zipCode:'abc', numberOfWorkers:-1 }, { mode:'send' });
    assert.strictEqual(invalid.ok, false);
    assert.ok(invalid.errors.email);
    assert.ok(invalid.errors.phone);
    assert.ok(invalid.errors.zipCode);
    assert.ok(invalid.errors.numberOfWorkers);
  }],
  ['invalid stored data recovery', () => {
    const { quoteService } = loadServices({ 'miami-trailer-quote-storage-v1':'not-json' });
    assert.strictEqual(quoteService.list().length, 0);
    assert.strictEqual(quoteService.save(baseQuote(), { mode:'Draft' }).ok, true);
  }]
];

let passed = 0;
for (const [name, run] of tests) {
  run();
  passed += 1;
  console.log(`ok - ${name}`);
}
console.log(`${passed} customer and quote service tests passed`);
