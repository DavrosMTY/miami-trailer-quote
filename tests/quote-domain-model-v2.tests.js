const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const path = require('path');

function loadDomain() {
  const sandbox = { console, Math, Date, JSON, String, Number, Boolean, Array, Object, RegExp };
  sandbox.globalThis = sandbox;
  const file = path.join(__dirname, '../www/services/quote-domain-model-v2.js');
  vm.runInNewContext(fs.readFileSync(file, 'utf8'), sandbox, { filename:'quote-domain-model-v2.js' });
  return sandbox.quoteDomainModelV2;
}

function legacyQuote(overrides = {}) {
  return {
    id: 'quote-legacy-1',
    quoteNumber: 'MIA-2026-0001',
    status: 'Sent',
    createdAt: '2026-07-01T10:00:00.000Z',
    updatedAt: '2026-07-02T10:00:00.000Z',
    expirationDate: '2026-07-16T10:00:00.000Z',
    customer: {
      id: 'cust-1',
      firstName: 'Ana',
      lastName: 'Rivera',
      businessName: 'Ana Foods',
      email: 'ana@example.com',
      phone: '3055551212',
      address: '1 Main St',
      city: 'Miami',
      state: 'FL',
      zipCode: '33101',
      notes: 'Prefers morning calls.',
      financingInterest: true
    },
    seller: 'Sales User',
    branch: 'MIA',
    trailerConfiguration: { trailerFt: 16, title: '16FT trailer', quoteMode: 'standard' },
    businessConcept: { name: 'Tacos' },
    equipment: [{ line: 1, sku: 'EQ-1', description: 'Griddle', quantity: 2, unitPrice: 500, category: 'Cooking' }],
    additionalFeatures: [{ id: 'feat-1', description: 'Extra shelf', quantity: 1, unitPrice: 100 }],
    fees: [{ sku: 'FEE-1', description: 'Document fee', quantity: 1, unitPrice: 50 }],
    discounts: [{ id: 'manual-discount', type: 'fixed', value: 25, active: true }],
    taxes: { taxRate: 7, financeFee: 0, downPaymentType: 'fixed', downPaymentValue: 200 },
    calculationBreakdown: {
      equipmentSubtotal: 1000,
      additionalFeaturesSubtotal: 100,
      deliverySubtotal: 0,
      feesSubtotal: 50,
      grossSubtotal: 1150,
      discountTotal: 25,
      taxableSubtotal: 1125,
      taxTotal: 78.75,
      finalTotal: 1203.75,
      downPayment: 200,
      remainingBalance: 1003.75
    },
    finalTotal: 1203.75,
    downPayment: 200,
    remainingBalance: 1003.75,
    notes: 'Internal quote note.',
    termsAndConditions: [{ id: 'term-1', text: 'Valid 15 days.' }],
    ...overrides
  };
}

const domain = loadDomain();

const tests = [
  ['quote v2 creation', () => {
    const result = domain.createQuoteV2(legacyQuote());
    assert.strictEqual(result.quote.schemaVersion, 2);
    assert.strictEqual(result.validation.ok, true);
  }],
  ['legacy quote conversion preserves ids and quote number', () => {
    const v2 = domain.legacyQuoteToV2(legacyQuote());
    assert.strictEqual(v2.id, 'quote-legacy-1');
    assert.strictEqual(v2.quoteNumber, 'MIA-2026-0001');
    assert.strictEqual(v2.status, 'sent');
  }],
  ['conversion is idempotent', () => {
    const v2 = domain.legacyQuoteToV2(legacyQuote());
    const again = domain.legacyQuoteToV2({ schemaVersion: 2, domainModel: v2 });
    assert.strictEqual(JSON.stringify(again), JSON.stringify(v2));
  }],
  ['customer snapshot separates reference and historical copy', () => {
    const source = legacyQuote();
    const v2 = domain.legacyQuoteToV2(source);
    source.customer.firstName = 'Changed';
    assert.strictEqual(v2.customer.customerId, 'cust-1');
    assert.strictEqual(v2.customer.customerSnapshot.firstName, 'Ana');
  }],
  ['equipment snapshots become line items', () => {
    const v2 = domain.legacyQuoteToV2(legacyQuote());
    const item = v2.lineItems.find(line => line.type === 'equipment');
    assert.strictEqual(item.sku, 'EQ-1');
    assert.strictEqual(item.quantity, 2);
    assert.strictEqual(item.unitPrice, 500);
    assert.strictEqual(item.subtotal, 1000);
    assert.strictEqual(item.snapshot.category, 'Cooking');
  }],
  ['discounts and taxes map to adjustments', () => {
    const v2 = domain.legacyQuoteToV2(legacyQuote());
    assert.strictEqual(v2.adjustments.discounts[0].amount, 25);
    assert.strictEqual(v2.adjustments.taxes[0].rate, 7);
    assert.strictEqual(v2.adjustments.taxes[0].amount, 78.75);
  }],
  ['totals are preserved without recalculation', () => {
    const v2 = domain.legacyQuoteToV2(legacyQuote());
    assert.strictEqual(v2.totals.grandTotal, 1203.75);
    assert.strictEqual(v2.totals.balance, 1003.75);
  }],
  ['missing optional fields are normalized', () => {
    const v2 = domain.legacyQuoteToV2(legacyQuote({ equipment: undefined, fees: undefined, termsAndConditions: undefined }));
    assert.strictEqual(Array.isArray(v2.lineItems), true);
    assert.strictEqual(Array.isArray(v2.terms), true);
  }],
  ['invalid required fields are reported', () => {
    const v2 = { ...domain.legacyQuoteToV2(legacyQuote()), id: '', quoteNumber: '' };
    const validation = domain.validateQuoteV2(v2);
    assert.strictEqual(validation.ok, false);
    assert.ok(validation.errors.some(error => error.field === 'id'));
    assert.ok(validation.errors.some(error => error.field === 'quoteNumber'));
  }],
  ['unsupported schema version is fatal', () => {
    const validation = domain.validateQuoteV2({ schemaVersion: 99 });
    assert.strictEqual(validation.ok, false);
    assert.ok(validation.fatal.some(error => error.field === 'schemaVersion'));
  }],
  ['round-trip compatibility returns legacy view', () => {
    const source = legacyQuote();
    const v2 = domain.legacyQuoteToV2(source);
    const legacy = domain.quoteV2ToLegacyView(v2);
    assert.strictEqual(legacy.schemaVersion, 2);
    assert.strictEqual(legacy.quoteNumber, source.quoteNumber);
    assert.strictEqual(legacy.customer.firstName, source.customer.firstName);
    assert.strictEqual(legacy.finalTotal, source.finalTotal);
  }],
  ['source quote is not mutated', () => {
    const source = legacyQuote();
    const before = JSON.stringify(source);
    domain.legacyQuoteToV2(source);
    assert.strictEqual(JSON.stringify(source), before);
  }]
];

let passed = 0;
for (const [name, run] of tests) {
  run();
  passed += 1;
  console.log(`ok - ${name}`);
}
console.log(`${passed} quote domain model v2 tests passed`);
