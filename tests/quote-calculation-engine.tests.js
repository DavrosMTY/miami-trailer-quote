const assert = require('assert');
const engine = require('../www/services/quote-calculation-engine.js');

function eq(actual, expected, label) {
  assert.strictEqual(actual, expected, label);
}

const tests = [
  ['base price only', () => {
    const r = engine.calculateQuote({ basePrice: 10000 });
    eq(r.finalTotal, 10000, 'finalTotal');
    eq(r.remainingBalance, 10000, 'remainingBalance');
  }],
  ['base plus equipment', () => {
    const r = engine.calculateQuote({ basePrice: 10000, equipment:[{ unitPrice:500, quantity:1 }] });
    eq(r.equipmentSubtotal, 500, 'equipmentSubtotal');
    eq(r.finalTotal, 10500, 'finalTotal');
  }],
  ['equipment multiple quantities', () => {
    const r = engine.calculateQuote({ equipment:[{ unitPrice:125.25, quantity:3 }] });
    eq(r.equipmentSubtotal, 375.75, 'equipmentSubtotal');
  }],
  ['additional features', () => {
    const r = engine.calculateQuote({ additionalFeatures:[{ unitPrice:800, quantity:2 }] });
    eq(r.additionalFeaturesSubtotal, 1600, 'additionalFeaturesSubtotal');
  }],
  ['fixed discount', () => {
    const r = engine.calculateQuote({ basePrice: 1000, discounts:[{ type:'fixed', value:150 }] });
    eq(r.discountTotal, 150, 'discountTotal');
    eq(r.finalTotal, 850, 'finalTotal');
  }],
  ['percentage discount', () => {
    const r = engine.calculateQuote({ basePrice: 1000, discounts:[{ type:'percentage', value:10 }] });
    eq(r.discountTotal, 100, 'discountTotal');
    eq(r.finalTotal, 900, 'finalTotal');
  }],
  ['tax', () => {
    const r = engine.calculateQuote({ basePrice: 1000, taxEnabled:true, taxRate:7 });
    eq(r.taxTotal, 70, 'taxTotal');
    eq(r.finalTotal, 1070, 'finalTotal');
  }],
  ['fixed down payment', () => {
    const r = engine.calculateQuote({ basePrice: 1000, downPayment:{ type:'fixed', value:250 } });
    eq(r.downPayment, 250, 'downPayment');
    eq(r.remainingBalance, 750, 'remainingBalance');
  }],
  ['percentage down payment', () => {
    const r = engine.calculateQuote({ basePrice: 1000, downPayment:{ type:'percentage', value:20 } });
    eq(r.downPayment, 200, 'downPayment');
    eq(r.remainingBalance, 800, 'remainingBalance');
  }],
  ['remaining balance floors at zero', () => {
    const r = engine.calculateQuote({ basePrice: 1000, downPayment:{ type:'fixed', value:2000 } });
    eq(r.downPayment, 1000, 'downPayment capped');
    eq(r.remainingBalance, 0, 'remainingBalance');
  }],
  ['empty values', () => {
    const r = engine.calculateQuote({});
    eq(r.finalTotal, 0, 'finalTotal');
    eq(r.taxableSubtotal, 0, 'taxableSubtotal');
  }],
  ['negative quantities are ignored', () => {
    const r = engine.calculateQuote({ equipment:[{ unitPrice:500, quantity:-2 }] });
    eq(r.equipmentSubtotal, 0, 'equipmentSubtotal');
    eq(r.finalTotal, 0, 'finalTotal');
  }],
  ['discount greater than subtotal is capped', () => {
    const r = engine.calculateQuote({ basePrice: 100, discounts:[{ type:'fixed', value:500 }] });
    eq(r.discountTotal, 100, 'discountTotal');
    eq(r.finalTotal, 0, 'finalTotal');
  }],
  ['monetary rounding', () => {
    const r = engine.calculateQuote({ equipment:[{ unitPrice:0.1, quantity:1 }, { unitPrice:0.2, quantity:1 }] });
    eq(r.equipmentSubtotal, 0.3, 'equipmentSubtotal');
    eq(r.finalTotal, 0.3, 'finalTotal');
  }],
  ['complete quote', () => {
    const r = engine.calculateQuote({
      basePrice: 10000,
      equipment:[{ unitPrice:1200, quantity:2 }],
      additionalFeatures:[{ unitPrice:500, quantity:1 }],
      labor:[{ unitPrice:750, quantity:1 }],
      delivery:[{ unitPrice:300, quantity:1 }],
      fees:[{ type:'fixed', value:100 }, { type:'percentage', value:1 }],
      discounts:[{ type:'percentage', value:10 }],
      taxEnabled:true,
      taxRate:7,
      downPayment:{ type:'percentage', value:25 }
    });
    eq(r.grossSubtotal, 14189.5, 'grossSubtotal');
    eq(r.discountTotal, 1418.95, 'discountTotal');
    eq(r.taxableSubtotal, 12770.55, 'taxableSubtotal');
    eq(r.taxTotal, 893.94, 'taxTotal');
    eq(r.finalTotal, 13664.49, 'finalTotal');
    eq(r.downPayment, 3416.12, 'downPayment');
    eq(r.remainingBalance, 10248.37, 'remainingBalance');
  }]
];

let passed = 0;
for (const [name, run] of tests) {
  run();
  passed += 1;
  console.log(`ok - ${name}`);
}

console.log(`${passed} quote calculation tests passed`);
