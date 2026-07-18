const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const path = require('path');

function loadServiceWithCountingRepository() {
  let store = { version:1, customers:[], quotes:[], counters:{ quoteYear:null, quoteSequence:0 } };
  const calls = { loadStore:0, saveStore:0 };
  const sandbox = {
    console,
    Math,
    Date,
    JSON,
    String,
    Number,
    Boolean,
    Array,
    Object,
    RegExp,
    Promise,
    persistenceProvider: {
      type: 'test',
      isAsync: true,
      store: {
        async loadStore() {
          calls.loadStore += 1;
          return JSON.parse(JSON.stringify(store));
        },
        async saveStore(next) {
          calls.saveStore += 1;
          store = JSON.parse(JSON.stringify(next));
          return { ok:true };
        }
      }
    }
  };
  sandbox.globalThis = sandbox;
  const domainFile = path.join(__dirname, '../www/services/quote-domain-model-v2.js');
  const file = path.join(__dirname, '../www/services/customer-quote-service.js');
  vm.runInNewContext(fs.readFileSync(domainFile, 'utf8'), sandbox, { filename:'quote-domain-model-v2.js' });
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), sandbox, { filename:'customer-quote-service.js' });
  return { customerService: sandbox.customerService, quoteService: sandbox.quoteService, calls, getStore: () => store };
}

(async () => {
  const { customerService, quoteService, calls, getStore } = loadServiceWithCountingRepository();

  const savedCustomer = await customerService.save({ id:'cust-test', firstName:'Repo', lastName:'User', email:'repo@example.com' });
  assert.strictEqual(savedCustomer.ok, true);
  assert.ok(calls.loadStore > 0);
  assert.ok(calls.saveStore > 0);

  const savedQuote = await quoteService.save({
    customer: { firstName:'Repo', lastName:'Buyer', email:'buyer@example.com' },
    calculationBreakdown: { finalTotal: 1200, downPayment: 200, remainingBalance: 1000 },
    finalTotal: 1200
  }, { mode:'Draft' });
  assert.strictEqual(savedQuote.ok, true);
  assert.strictEqual(getStore().quotes.length, 1);

  const missing = await quoteService.update('missing', { status:'Sent' });
  assert.strictEqual(missing.ok, false);
  assert.match(missing.error, /not found/i);

  console.log('3 async persistence service integration checks passed');
})().catch(error => {
  console.error(error.stack || error.message);
  process.exit(1);
});
