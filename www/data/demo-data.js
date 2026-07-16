(function (root) {
  const branch = root.companyConfig?.branch?.code || 'MIA';
  const now = new Date();
  const daysAgo = (days) => new Date(now.getTime() - days * 86400000).toISOString();
  const daysFromNow = (days) => new Date(now.getTime() + days * 86400000).toISOString();

  const customers = [
    { id:'demo-cust-sofia', firstName:'Sofia', lastName:'Martinez', businessName:'Citrus Grove Tacos', email:'sofia@example.com', phone:'(555) 010-1001', address:'', city:'Demo City', state:'FL', zipCode:'33100', preferredLanguage:'English', foodConcept:'Tacos and Mexican Food', numberOfWorkers:3, financingInterest:true, notes:'Demo customer for client preview.', createdAt:daysAgo(18), updatedAt:daysAgo(1) },
    { id:'demo-cust-diego', firstName:'Diego', lastName:'Alvarez', businessName:'Alvarez Coffee Lab', email:'diego@example.com', phone:'(555) 010-1002', address:'', city:'Sample Beach', state:'FL', zipCode:'33101', preferredLanguage:'Spanish', foodConcept:'Coffee', numberOfWorkers:2, financingInterest:false, notes:'Demo customer for beverage workflow.', createdAt:daysAgo(12), updatedAt:daysAgo(2) },
    { id:'demo-cust-jasmine', firstName:'Jasmine', lastName:'Rios', businessName:'Harbor Bowl Co.', email:'jasmine@example.com', phone:'(555) 010-1003', address:'', city:'Preview Park', state:'FL', zipCode:'33102', preferredLanguage:'English', foodConcept:'Desserts', numberOfWorkers:2, financingInterest:true, notes:'Fictional customer record.', createdAt:daysAgo(9), updatedAt:daysAgo(3) },
    { id:'demo-cust-carlos', firstName:'Carlos', lastName:'Mendez', businessName:'Mendez Street Grill', email:'carlos@example.com', phone:'(555) 010-1004', address:'', city:'Demo Harbor', state:'FL', zipCode:'33103', preferredLanguage:'Spanish', foodConcept:'Burgers and Fries', numberOfWorkers:4, financingInterest:false, notes:'Fictional sales pipeline contact.', createdAt:daysAgo(7), updatedAt:daysAgo(4) },
    { id:'demo-cust-taylor', firstName:'Taylor', lastName:'Brooks', businessName:'Brooks Frozen Treats', email:'taylor@example.com', phone:'(555) 010-1005', address:'', city:'Sample Key', state:'FL', zipCode:'33104', preferredLanguage:'English', foodConcept:'Ice Cream', numberOfWorkers:1, financingInterest:true, notes:'Demo-only lead converted to quote.', createdAt:daysAgo(5), updatedAt:daysAgo(1) }
  ];

  const quoteItems = [
    { line:1, sku:'DEMO-TRAILER-16', description:'16 ft demo trailer shell', quantity:1, unitPrice:40500, active:true },
    { line:2, sku:'DEMO-GRIDDLE', description:'Demo griddle package', quantity:1, unitPrice:1850, active:true },
    { line:3, sku:'DEMO-FRYER', description:'Demo fryer package', quantity:1, unitPrice:1450, active:true },
    { line:4, sku:'DEMO-COLD-PREP', description:'Demo refrigerated prep table', quantity:1, unitPrice:2450, active:true }
  ];

  const quotes = [
    { id:'demo-quote-001', quoteNumber:'DEMO-2026-0001', createdAt:daysAgo(8), updatedAt:daysAgo(1), expirationDate:daysFromNow(6), status:'Sent', customer:customers[0], seller:'Demo Sales', branch, trailerConfiguration:{ templateIndex:2, quoteMode:'REGULAR', title:'16 ft Street Food Trailer', trailerFt:16 }, businessConcept:{ name:'Tacos and Mexican Food' }, equipment:quoteItems, additionalFeatures:[], fees:[{ sku:'DEMO-DELIVERY', description:'Demo delivery allowance', quantity:1, unitPrice:1200, active:true }], discounts:[], taxes:{ taxRate:0, financeFee:0, discountType:'fixed', discountValue:0, downPaymentType:'percentage', downPaymentValue:20 }, calculationBreakdown:{ finalTotal:47450, downPayment:9490, remainingBalance:37960 }, finalTotal:47450, downPayment:9490, remainingBalance:37960, notes:'Demo quote only.', termsAndConditions:[] },
    { id:'demo-quote-002', quoteNumber:'DEMO-2026-0002', createdAt:daysAgo(11), updatedAt:daysAgo(2), expirationDate:daysFromNow(10), status:'Viewed', customer:customers[1], seller:'Demo Sales', branch, trailerConfiguration:{ templateIndex:0, quoteMode:'REGULAR', title:'12 ft Coffee Trailer', trailerFt:12 }, businessConcept:{ name:'Coffee' }, equipment:[quoteItems[0], { line:2, sku:'DEMO-COFFEE', description:'Demo beverage equipment allowance', quantity:1, unitPrice:6200, active:true }], additionalFeatures:[], fees:[], discounts:[], taxes:{}, calculationBreakdown:{ finalTotal:38700, downPayment:7740, remainingBalance:30960 }, finalTotal:38700, downPayment:7740, remainingBalance:30960, notes:'Demo quote only.', termsAndConditions:[] },
    { id:'demo-quote-003', quoteNumber:'DEMO-2026-0003', createdAt:daysAgo(14), updatedAt:daysAgo(4), expirationDate:daysFromNow(2), status:'Draft', customer:customers[2], seller:'Demo Sales', branch, trailerConfiguration:{ templateIndex:1, quoteMode:'REGULAR', title:'14 ft Bowl Trailer', trailerFt:14 }, businessConcept:{ name:'Desserts' }, equipment:[quoteItems[0], { line:2, sku:'DEMO-FREEZER', description:'Demo freezer package', quantity:1, unitPrice:2950, active:true }], additionalFeatures:[], fees:[], discounts:[], taxes:{}, calculationBreakdown:{ finalTotal:42100, downPayment:8420, remainingBalance:33680 }, finalTotal:42100, downPayment:8420, remainingBalance:33680, notes:'Demo quote only.', termsAndConditions:[] },
    { id:'demo-quote-004', quoteNumber:'DEMO-2026-0004', createdAt:daysAgo(20), updatedAt:daysAgo(5), expirationDate:daysFromNow(12), status:'Approved', customer:customers[3], seller:'Demo Sales', branch, trailerConfiguration:{ templateIndex:3, quoteMode:'REGULAR', title:'20 ft Grill Trailer', trailerFt:20 }, businessConcept:{ name:'Burgers and Fries' }, equipment:quoteItems, additionalFeatures:[], fees:[], discounts:[], taxes:{}, calculationBreakdown:{ finalTotal:53800, downPayment:10760, remainingBalance:43040 }, finalTotal:53800, downPayment:10760, remainingBalance:43040, notes:'Demo quote only.', termsAndConditions:[] }
  ];

  root.demoData = {
    brand: {
      companyName: 'Demo Trailer Studio',
      applicationName: 'Demo Quote Builder',
      branchName: 'Demo Market',
      branchCity: 'Sample City',
      branchState: 'FL',
      timezone: 'America/New_York'
    },
    store: { version:1, customers, quotes, counters:{ quoteYear:2026, quoteSequence:4 } },
    leads: [
      { name:'Taylor Brooks', business:'Brooks Frozen Treats', concept:'Ice Cream', stage:'Qualified', owner:'Demo Sales', nextStep:'Layout review' },
      { name:'Sofia Martinez', business:'Citrus Grove Tacos', concept:'Tacos', stage:'Proposal', owner:'Demo Sales', nextStep:'Financing follow-up' },
      { name:'Carlos Mendez', business:'Mendez Street Grill', concept:'Burgers', stage:'Won', owner:'Demo Sales', nextStep:'Production handoff' },
      { name:'Jasmine Rios', business:'Harbor Bowl Co.', concept:'Desserts', stage:'Draft', owner:'Demo Sales', nextStep:'Menu discovery' }
    ],
    appointments: [
      { time:'10:30 AM', client:'Sofia Martinez', description:'Review 16 ft demo quote', type:'Quote review', status:'Confirmed' },
      { time:'1:00 PM', client:'Diego Alvarez', description:'Coffee workflow discovery', type:'Discovery', status:'Tentative' },
      { time:'3:30 PM', client:'Taylor Brooks', description:'Financing options walkthrough', type:'Financing', status:'Confirmed' }
    ],
    inventory: [
      { item:'Demo 12 ft shell', category:'Trailer shell', availability:'Available', location:'Demo inventory' },
      { item:'Demo 16 ft shell', category:'Trailer shell', availability:'Reserved', location:'Demo inventory' },
      { item:'Griddle package', category:'Cooking equipment', availability:'Available', location:'Demo inventory' },
      { item:'Cold prep package', category:'Refrigeration', availability:'Limited', location:'Demo inventory' }
    ],
    financing: [
      { client:'Sofia Martinez', option:'20% down demo plan', status:'Pending review' },
      { client:'Taylor Brooks', option:'Monthly estimate demo', status:'Requested' },
      { client:'Jasmine Rios', option:'Deposit schedule demo', status:'Draft' }
    ],
    notifications: [
      'Demo quote DEMO-2026-0001 was viewed.',
      'Taylor Brooks requested financing details.',
      'Demo inventory changed for 16 ft shell.'
    ],
    pipeline: [
      { stage:'New', count:5, value:128000 },
      { stage:'Qualified', count:4, value:176000 },
      { stage:'Proposal', count:3, value:132250 },
      { stage:'Won', count:1, value:53800 }
    ],
    metrics: {
      newLeads: { value: 18, note: 'Fictional leads this month', trend: 'positive' },
      quotesSent: { value: 7, note: 'Demo sent or viewed', trend: 'positive' },
      revenue: { value: 436050, note: 'Fictional pipeline value', trend: 'neutral' },
      closedWon: { value: 1, note: 'Demo won quote', trend: 'positive' }
    },
    catalog: {
      meta: {
        id: 'demo-catalog-v1',
        name: 'Demo Trailer Studio Catalog',
        currency: 'USD',
        priceStatus: 'FICTIONAL_DEMO_ONLY',
        lastUpdated: '2026-07-15',
        notes: 'Fictional catalog for client preview. Not for commercial use.'
      },
      trailerSizes: [
        { id:'demo-trailer-12', name:'12 ft demo trailer', lengthFt:12, widthFt:8, provisionalBasePrice:32500, recommendedWorkerCapacity:'1-2', description:'Compact fictional trailer for beverage and dessert concepts.', active:true, displayOrder:10, isProvisionalPrice:true },
        { id:'demo-trailer-14', name:'14 ft demo trailer', lengthFt:14, widthFt:8, provisionalBasePrice:36500, recommendedWorkerCapacity:'2', description:'Balanced fictional trailer for focused food concepts.', active:true, displayOrder:20, isProvisionalPrice:true },
        { id:'demo-trailer-16', name:'16 ft demo trailer', lengthFt:16, widthFt:8, provisionalBasePrice:40500, recommendedWorkerCapacity:'2-3', description:'Mid-size fictional trailer for street-food workflows.', active:true, displayOrder:30, isProvisionalPrice:true },
        { id:'demo-trailer-20', name:'20 ft demo trailer', lengthFt:20, widthFt:8, provisionalBasePrice:48500, recommendedWorkerCapacity:'3-4', description:'Large fictional trailer for multi-station service.', active:true, displayOrder:40, isProvisionalPrice:true }
      ],
      equipmentCategories: [
        { id:'demo-cat-cooking', name:'Cooking Equipment', displayOrder:10, active:true },
        { id:'demo-cat-cold', name:'Cold Storage', displayOrder:20, active:true },
        { id:'demo-cat-prep', name:'Preparation', displayOrder:30, active:true },
        { id:'demo-cat-service', name:'Service Features', displayOrder:40, active:true }
      ],
      equipment: [
        { id:'demo-eq-griddle', name:'Demo Griddle', categoryId:'demo-cat-cooking', description:'Fictional flat-top package for preview quotes.', provisionalPrice:1850, active:true, displayOrder:10, requiresVentilation:true, requiresGas:true, requiresElectricity:false, dependencies:[], incompatibleEquipmentIds:[], isProvisionalPrice:true },
        { id:'demo-eq-fryer', name:'Demo Fryer', categoryId:'demo-cat-cooking', description:'Fictional fryer package for sample menus.', provisionalPrice:1450, active:true, displayOrder:20, requiresVentilation:true, requiresGas:true, requiresElectricity:false, dependencies:[], incompatibleEquipmentIds:[], isProvisionalPrice:true },
        { id:'demo-eq-prep-table', name:'Demo Prep Table', categoryId:'demo-cat-prep', description:'Fictional refrigerated prep station.', provisionalPrice:2450, active:true, displayOrder:30, requiresVentilation:false, requiresGas:false, requiresElectricity:true, dependencies:[], incompatibleEquipmentIds:[], isProvisionalPrice:true },
        { id:'demo-eq-freezer', name:'Demo Upright Freezer', categoryId:'demo-cat-cold', description:'Fictional freezer for sample inventory planning.', provisionalPrice:2950, active:true, displayOrder:40, requiresVentilation:false, requiresGas:false, requiresElectricity:true, dependencies:[], incompatibleEquipmentIds:[], isProvisionalPrice:true },
        { id:'demo-eq-window', name:'Demo Serving Window', categoryId:'demo-cat-service', description:'Fictional service window package.', provisionalPrice:1800, active:true, displayOrder:50, requiresVentilation:false, requiresGas:false, requiresElectricity:false, dependencies:[], incompatibleEquipmentIds:[], isProvisionalPrice:true }
      ],
      additionalFeatures: [
        { id:'demo-feature-wrap', name:'Demo exterior wrap', description:'Fictional branding allowance.', provisionalPrice:4200, active:true, displayOrder:10, isProvisionalPrice:true },
        { id:'demo-feature-delivery', name:'Demo delivery allowance', description:'Fictional delivery line for preview quotes.', provisionalPrice:1200, active:true, displayOrder:20, isProvisionalPrice:true },
        { id:'demo-feature-layout', name:'Demo custom layout', description:'Fictional layout planning allowance.', provisionalPrice:1500, active:true, displayOrder:30, isProvisionalPrice:true }
      ],
      businessConcepts: [
        { id:'demo-concept-tacos', name:'Tacos', description:'Fictional taco concept for quote walkthroughs.', recommendedTrailerSizeIds:['demo-trailer-16','demo-trailer-20'], recommendedEquipmentIds:['demo-eq-griddle','demo-eq-prep-table'], active:true, displayOrder:10 },
        { id:'demo-concept-coffee', name:'Coffee', description:'Fictional coffee concept for beverage demos.', recommendedTrailerSizeIds:['demo-trailer-12','demo-trailer-14'], recommendedEquipmentIds:['demo-eq-prep-table','demo-eq-window'], active:true, displayOrder:20 },
        { id:'demo-concept-desserts', name:'Desserts', description:'Fictional dessert concept with cold storage.', recommendedTrailerSizeIds:['demo-trailer-12','demo-trailer-14'], recommendedEquipmentIds:['demo-eq-freezer','demo-eq-window'], active:true, displayOrder:30 },
        { id:'demo-concept-burgers', name:'Burgers', description:'Fictional grill concept for sales pipeline examples.', recommendedTrailerSizeIds:['demo-trailer-16','demo-trailer-20'], recommendedEquipmentIds:['demo-eq-griddle','demo-eq-fryer'], active:true, displayOrder:40 }
      ],
      pricingRules: [
        { id:'demo-rule-validity', name:'Demo quote validity', type:'terms', valueType:'days', value:15, description:'Fictional validity period for preview only.', active:true, isProvisional:true },
        { id:'demo-rule-financing', name:'Demo financing placeholder', type:'financing', valueType:'text', value:0, description:'Fictional financing display only. No sensitive application details are included.', active:true, isProvisional:true }
      ],
      quoteTerms: [
        { id:'demo-term-fictional', title:'Fictional demo data', text:'Data shown is fictional and changes may not be saved.', active:true, displayOrder:10 },
        { id:'demo-term-no-offer', title:'Not a commercial offer', text:'Demo totals and line items are sample values for presentation only.', active:true, displayOrder:20 }
      ]
    },
    quoteBuilderData: {
      priceCatalog: {
        DEMO_TRAILER_12:{ description:'12 ft demo trailer shell', category:'TRAILER', prices:{ [branch]:32500 } },
        DEMO_TRAILER_14:{ description:'14 ft demo trailer shell', category:'TRAILER', prices:{ [branch]:36500 } },
        DEMO_TRAILER_16:{ description:'16 ft demo trailer shell', category:'TRAILER', prices:{ [branch]:40500 } },
        DEMO_TRAILER_20:{ description:'20 ft demo trailer shell', category:'TRAILER', prices:{ [branch]:48500 } },
        DEMO_GRIDDLE:{ description:'Demo griddle package', category:'COOKING', prices:{ [branch]:1850 } },
        DEMO_FRYER:{ description:'Demo fryer package', category:'COOKING', prices:{ [branch]:1450 } },
        DEMO_RANGE:{ description:'Demo four-burner range', category:'COOKING', prices:{ [branch]:2100 } },
        DEMO_COLD_PREP:{ description:'Demo refrigerated prep table', category:'COLD', prices:{ [branch]:2450 } },
        DEMO_FREEZER:{ description:'Demo upright freezer', category:'COLD', prices:{ [branch]:2950 } },
        DEMO_SINKS:{ description:'Demo sink and plumbing package', category:'INSIDE', prices:{ [branch]:2700 } },
        DEMO_HOOD:{ description:'Demo ventilation and fire package', category:'VENTILATION', prices:{ [branch]:5450 } },
        DEMO_WRAP:{ description:'Demo exterior wrap allowance', category:'EXTERIOR', prices:{ [branch]:4200 } },
        DEMO_DELIVERY:{ description:'Demo delivery allowance', category:'MISC', prices:{ [branch]:1200 } }
      },
      branchTemplates: {
        [branch]: [
          { title:'12 ft Coffee Trailer', trailerFt:12, baseSku:'DEMO_TRAILER_12', items:[{ line:1, sku:'DEMO_TRAILER_12', qty:1 }, { line:2, sku:'DEMO_COLD_PREP', qty:1 }, { line:3, sku:'DEMO_SINKS', qty:1 }], fees:[{ sku:'DEMO_DELIVERY', qty:1 }] },
          { title:'14 ft Bowl Trailer', trailerFt:14, baseSku:'DEMO_TRAILER_14', items:[{ line:1, sku:'DEMO_TRAILER_14', qty:1 }, { line:2, sku:'DEMO_COLD_PREP', qty:1 }, { line:3, sku:'DEMO_FREEZER', qty:1 }, { line:4, sku:'DEMO_SINKS', qty:1 }], fees:[{ sku:'DEMO_DELIVERY', qty:1 }] },
          { title:'16 ft Street Food Trailer', trailerFt:16, baseSku:'DEMO_TRAILER_16', items:[{ line:1, sku:'DEMO_TRAILER_16', qty:1 }, { line:2, sku:'DEMO_GRIDDLE', qty:1 }, { line:3, sku:'DEMO_RANGE', qty:1 }, { line:4, sku:'DEMO_COLD_PREP', qty:1 }, { line:5, sku:'DEMO_HOOD', qty:1 }], fees:[{ sku:'DEMO_DELIVERY', qty:1 }] },
          { title:'20 ft Grill Trailer', trailerFt:20, baseSku:'DEMO_TRAILER_20', items:[{ line:1, sku:'DEMO_TRAILER_20', qty:1 }, { line:2, sku:'DEMO_GRIDDLE', qty:1 }, { line:3, sku:'DEMO_FRYER', qty:1 }, { line:4, sku:'DEMO_COLD_PREP', qty:1 }, { line:5, sku:'DEMO_HOOD', qty:1 }, { line:6, sku:'DEMO_WRAP', qty:1 }], fees:[{ sku:'DEMO_DELIVERY', qty:1 }] }
        ]
      }
    }
  };
  const qb = root.demoData.quoteBuilderData;
  Object.values(qb.branchTemplates || {}).forEach(templates => {
    (templates || []).forEach(template => {
      ['items', 'fees'].forEach(key => {
        template[key] = (template[key] || []).map(entry => {
          const catalogItem = qb.priceCatalog[entry.sku] || {};
          return {
            line: Number(entry.line || 0),
            sku: entry.sku,
            description: catalogItem.description || entry.description || entry.sku,
            qty: Number(entry.qty || entry.quantity || 1),
            price: Number(catalogItem.prices?.[branch] || entry.price || entry.unitPrice || 0),
            is_select: false
          };
        });
      });
    });
  });
})(typeof window !== 'undefined' ? window : globalThis);
