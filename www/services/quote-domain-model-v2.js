(function (root) {
  const QUOTE_SCHEMA_VERSION = 2;
  const STATUS_MAP = Object.freeze({
    Draft: 'draft',
    Prepared: 'prepared',
    Sent: 'sent',
    Viewed: 'viewed',
    Approved: 'accepted',
    Rejected: 'rejected',
    Expired: 'expired',
    Cancelled: 'cancelled',
    Canceled: 'cancelled',
    'Converted to Sale': 'converted'
  });
  const V2_STATUSES = Object.freeze(['draft', 'prepared', 'sent', 'viewed', 'accepted', 'rejected', 'expired', 'cancelled', 'converted']);

  function clone(value) {
    return JSON.parse(JSON.stringify(value ?? null));
  }

  function nowIso() {
    return new Date().toISOString();
  }

  function makeStableId(prefix) {
    const random = Math.random().toString(36).slice(2, 9);
    return `${prefix}-${Date.now().toString(36)}-${random}`;
  }

  function toNumber(value, fallback = 0) {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }

  function toMoney(value) {
    return Math.round(toNumber(value) * 100) / 100;
  }

  function lineSubtotal(quantity, unitPrice) {
    return toMoney(toNumber(quantity, 1) * toMoney(unitPrice));
  }

  function normalizeStatus(status) {
    const value = String(status || '').trim();
    if (V2_STATUSES.includes(value)) return value;
    return STATUS_MAP[value] || 'draft';
  }

  function legacyStatus(status) {
    const normalized = normalizeStatus(status);
    const entry = Object.entries(STATUS_MAP).find(([, v]) => v === normalized);
    return entry ? entry[0] : 'Draft';
  }

  function fullName(customer = {}) {
    return [customer.firstName, customer.lastName].filter(Boolean).join(' ').trim();
  }

  function normalizeCustomerSnapshot(customer = {}) {
    return {
      customerId: customer.id || null,
      customerSnapshot: {
        id: customer.id || null,
        firstName: String(customer.firstName || '').trim(),
        lastName: String(customer.lastName || '').trim(),
        name: fullName(customer),
        businessName: String(customer.businessName || '').trim(),
        email: String(customer.email || '').trim(),
        phone: String(customer.phone || '').trim(),
        address: String(customer.address || '').trim(),
        city: String(customer.city || '').trim(),
        state: String(customer.state || '').trim(),
        zipCode: String(customer.zipCode || '').trim(),
        preferredLanguage: String(customer.preferredLanguage || '').trim(),
        foodConcept: String(customer.foodConcept || '').trim(),
        numberOfWorkers: toNumber(customer.numberOfWorkers, 0),
        financingInterest: Boolean(customer.financingInterest),
        notes: String(customer.notes || '').trim()
      }
    };
  }

  function normalizeTrailerConfig(input = {}) {
    return {
      trailerSize: input.trailerSize || input.trailerFt || null,
      baseModel: input.baseModel || input.title || '',
      width: input.width || null,
      length: input.length || input.trailerFt || null,
      axles: input.axles || null,
      serviceWindows: clone(input.serviceWindows || []),
      doors: clone(input.doors || []),
      exteriorFinish: input.exteriorFinish || null,
      interiorFinish: input.interiorFinish || null,
      electricalPackage: input.electricalPackage || null,
      gasPackage: input.gasPackage || null,
      plumbingPackage: input.plumbingPackage || null,
      ventilation: input.ventilation || null,
      fireSuppression: input.fireSuppression || null,
      tanks: input.tanks || null,
      power: input.power || input.generator || input.shorePower || null,
      customizations: clone(input.customizations || []),
      legacy: clone(input)
    };
  }

  function createLineItem(raw = {}, defaults = {}) {
    const quantity = toNumber(raw.quantity ?? raw.qty, 1);
    const unitPrice = toMoney(raw.unitPrice ?? raw.price ?? 0);
    const subtotal = toMoney(raw.subtotal ?? lineSubtotal(quantity, unitPrice));
    return {
      id: raw.id || makeStableId('line'),
      type: raw.type || defaults.type || 'other',
      catalogItemId: raw.catalogItemId || raw.catalogId || null,
      code: raw.code || raw.sku || null,
      sku: raw.sku || raw.code || null,
      name: raw.name || raw.description || '',
      description: raw.description || raw.name || '',
      quantity,
      unitPrice,
      subtotal,
      taxable: raw.taxable !== false,
      discountable: raw.discountable !== false,
      source: raw.source || defaults.source || 'legacy',
      snapshot: clone(raw.snapshot || {
        category: raw.category || null,
        dimensions: raw.dimensions || null,
        priceSource: raw.priceSource || (raw._priceOverride != null ? 'manual-override' : 'catalog-or-template'),
        catalogVersion: raw.catalogVersion || null,
        capturedAt: raw.capturedAt || null
      }),
      sortOrder: toNumber(raw.sortOrder ?? raw.line, defaults.sortOrder || 0),
      notes: raw.notes || '',
      active: raw.active !== false
    };
  }

  function equipmentToLineItems(equipment = []) {
    return (Array.isArray(equipment) ? equipment : [])
      .filter(item => item && item.active !== false)
      .map((item, index) => createLineItem(item, { type: 'equipment', sortOrder: index + 100, source: 'legacy-equipment' }));
  }

  function featuresToLineItems(features = []) {
    return (Array.isArray(features) ? features : [])
      .filter(item => item && item.active !== false)
      .map((item, index) => createLineItem(item, { type: 'additional-feature', sortOrder: index + 500, source: 'legacy-additional-features' }));
  }

  function feesToLineItems(fees = []) {
    return (Array.isArray(fees) ? fees : [])
      .filter(item => item && item.active !== false)
      .map((item, index) => createLineItem(item, { type: 'fee', sortOrder: index + 800, source: 'legacy-fees' }));
  }

  function normalizeAdjustments(legacy = {}) {
    const discounts = (Array.isArray(legacy.discounts) ? legacy.discounts : []).map(item => ({
      id: item.id || makeStableId('discount'),
      type: item.type || 'fixed',
      amount: item.type === 'percentage' ? null : toMoney(item.value ?? item.amount ?? 0),
      percentage: item.type === 'percentage' ? toNumber(item.value ?? item.percentage, 0) : null,
      source: item.source || 'legacy-discount',
      active: item.active !== false,
      notes: item.notes || ''
    }));
    const taxes = legacy.taxes || {};
    return {
      discounts,
      credits: [],
      fees: (Array.isArray(legacy.fees) ? legacy.fees : []).map(item => createLineItem(item, { type: 'fee', source: 'legacy-fees' })),
      taxes: [{
        id: 'sales-tax',
        type: 'sales-tax',
        rate: toNumber(taxes.taxRate, 0),
        amount: toMoney(legacy.calculationBreakdown?.taxTotal || 0),
        source: 'calculation-engine',
        active: toNumber(taxes.taxRate, 0) > 0
      }],
      manualAdjustments: []
    };
  }

  function normalizeTotals(legacy = {}) {
    const calc = legacy.calculationBreakdown || {};
    return {
      subtotal: toMoney(calc.grossSubtotal ?? calc.grossBeforeFees ?? 0),
      equipmentTotal: toMoney(calc.equipmentSubtotal || 0),
      featuresTotal: toMoney(calc.additionalFeaturesSubtotal || 0),
      deliveryTotal: toMoney(calc.deliverySubtotal || 0),
      feeTotal: toMoney(calc.feesSubtotal || 0),
      discountTotal: toMoney(calc.discountTotal || 0),
      taxableSubtotal: toMoney(calc.taxableSubtotal || 0),
      taxTotal: toMoney(calc.taxTotal || 0),
      grandTotal: toMoney(legacy.finalTotal ?? calc.finalTotal ?? 0),
      downPayment: toMoney(legacy.downPayment ?? calc.downPayment ?? 0),
      financedAmount: toMoney(calc.financedAmount ?? Math.max(0, toNumber(legacy.finalTotal ?? calc.finalTotal) - toNumber(legacy.downPayment ?? calc.downPayment))),
      balance: toMoney(legacy.remainingBalance ?? calc.remainingBalance ?? 0)
    };
  }

  function legacyQuoteToV2(input = {}, options = {}) {
    if (input.schemaVersion === QUOTE_SCHEMA_VERSION && input.domainModel?.schemaVersion === QUOTE_SCHEMA_VERSION) {
      return clone(input.domainModel);
    }
    if (input.schemaVersion === QUOTE_SCHEMA_VERSION && !input.domainModel) {
      return clone(input);
    }
    const customer = normalizeCustomerSnapshot(input.customer || input.customerSnapshot || {});
    const lineItems = [
      ...equipmentToLineItems(input.equipment),
      ...featuresToLineItems(input.additionalFeatures),
      ...feesToLineItems(input.fees)
    ];
    const createdAt = input.createdAt || input.timestamps?.createdAt || nowIso();
    const updatedAt = input.updatedAt || input.timestamps?.updatedAt || createdAt;
    return {
      schemaVersion: QUOTE_SCHEMA_VERSION,
      id: input.id || makeStableId('quote'),
      quoteNumber: input.quoteNumber || '',
      status: normalizeStatus(input.status),
      revision: toNumber(input.revision, 1) || 1,
      customer,
      seller: {
        name: typeof input.seller === 'string' ? input.seller : (input.seller?.name || '')
      },
      branch: {
        code: input.branch?.code || input.branch || 'MIA',
        name: input.branch?.name || ''
      },
      businessConcept: clone(input.businessConcept || { name: input.customer?.foodConcept || '' }),
      trailer: normalizeTrailerConfig(input.trailer || input.trailerConfiguration || {}),
      lineItems,
      adjustments: normalizeAdjustments(input),
      delivery: clone(input.delivery || { required: false, lineItems: [] }),
      financing: clone(input.financing || {
        interested: Boolean(input.customer?.financingInterest),
        financeFee: toMoney(input.taxes?.financeFee || 0),
        downPaymentType: input.taxes?.downPaymentType || null,
        downPaymentValue: toNumber(input.taxes?.downPaymentValue, 0)
      }),
      calculations: clone(input.calculationBreakdown || input.calculations || {}),
      totals: normalizeTotals(input),
      notes: {
        customer: input.customer?.notes || '',
        internal: input.notes || '',
        public: input.publicNotes || ''
      },
      terms: clone(input.termsAndConditions || input.terms || []),
      attachments: clone(input.attachments || []),
      presentation: {
        layoutReferences: clone(input.layoutReferences || input.floorPlanReferences || []),
        pdfReady: false
      },
      metadata: {
        ...clone(input.metadata || {}),
        source: input.schemaVersion ? 'quote-v2' : 'legacy-quote',
        legacyQuoteId: input.id || null,
        warnings: clone(options.warnings || [])
      },
      timestamps: { createdAt, updatedAt, expirationDate: input.expirationDate || null }
    };
  }

  function quoteV2ToLegacyView(input = {}) {
    const v2 = legacyQuoteToV2(input);
    const equipment = v2.lineItems.filter(item => item.type === 'equipment').map(item => ({
      line: item.sortOrder,
      sku: item.sku || item.code,
      description: item.description,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      active: item.active
    }));
    const fees = v2.lineItems.filter(item => item.type === 'fee').map(item => ({
      sku: item.sku || item.code,
      description: item.description,
      quantity: item.quantity,
      unitPrice: item.unitPrice,
      active: item.active
    }));
    return {
      id: v2.id,
      schemaVersion: 2,
      domainModel: clone(v2),
      quoteNumber: v2.quoteNumber,
      createdAt: v2.timestamps.createdAt,
      updatedAt: v2.timestamps.updatedAt,
      expirationDate: v2.timestamps.expirationDate,
      status: legacyStatus(v2.status),
      customer: clone(v2.customer.customerSnapshot),
      seller: v2.seller.name,
      branch: v2.branch.code,
      trailerConfiguration: clone(v2.trailer.legacy || {}),
      businessConcept: clone(v2.businessConcept),
      equipment,
      additionalFeatures: v2.lineItems.filter(item => item.type === 'additional-feature'),
      fees,
      discounts: clone(v2.adjustments.discounts),
      taxes: {
        taxRate: v2.adjustments.taxes?.[0]?.rate || 0,
        financeFee: v2.financing.financeFee || 0,
        downPaymentType: v2.financing.downPaymentType || null,
        downPaymentValue: v2.financing.downPaymentValue || 0
      },
      calculationBreakdown: clone(v2.calculations),
      finalTotal: v2.totals.grandTotal,
      downPayment: v2.totals.downPayment,
      remainingBalance: v2.totals.balance,
      notes: v2.notes.internal || v2.notes.customer || '',
      termsAndConditions: clone(v2.terms),
      attachments: clone(v2.attachments)
    };
  }

  function validateQuoteV2(input = {}) {
    const errors = [];
    const warnings = [];
    const fatal = [];
    if (input.schemaVersion !== QUOTE_SCHEMA_VERSION) fatal.push({ field: 'schemaVersion', message: 'Unsupported quote schema version.' });
    if (!input.id) errors.push({ field: 'id', message: 'Quote id is required.' });
    if (!input.quoteNumber) errors.push({ field: 'quoteNumber', message: 'Quote number is required.' });
    if (!V2_STATUSES.includes(input.status)) errors.push({ field: 'status', message: 'Unsupported quote status.' });
    if (!Number.isInteger(Number(input.revision)) || Number(input.revision) < 1) errors.push({ field: 'revision', message: 'Revision must be a positive integer.' });
    if (!input.timestamps?.createdAt) errors.push({ field: 'timestamps.createdAt', message: 'Created timestamp is required.' });
    if (!input.timestamps?.updatedAt) errors.push({ field: 'timestamps.updatedAt', message: 'Updated timestamp is required.' });
    (input.lineItems || []).forEach((item, index) => {
      if (!item.id) errors.push({ field: `lineItems.${index}.id`, message: 'Line item id is required.' });
      if (!item.type) errors.push({ field: `lineItems.${index}.type`, message: 'Line item type is required.' });
      if (toNumber(item.quantity, NaN) < 0) errors.push({ field: `lineItems.${index}.quantity`, message: 'Quantity cannot be negative.' });
      ['unitPrice', 'subtotal'].forEach(field => {
        if (!Number.isFinite(Number(item[field]))) errors.push({ field: `lineItems.${index}.${field}`, message: `${field} must be numeric.` });
      });
    });
    ['grandTotal', 'downPayment', 'balance'].forEach(field => {
      if (!Number.isFinite(Number(input.totals?.[field]))) errors.push({ field: `totals.${field}`, message: `${field} must be numeric.` });
    });
    if (!input.customer?.customerSnapshot) warnings.push({ field: 'customer.customerSnapshot', message: 'Customer snapshot is missing.' });
    return { ok: fatal.length === 0 && errors.length === 0, fatal, errors, warnings };
  }

  function createQuoteV2(input = {}) {
    const v2 = legacyQuoteToV2({ ...input, schemaVersion: undefined });
    return { quote: v2, validation: validateQuoteV2(v2) };
  }

  root.quoteDomainModelV2 = {
    schemaVersion: QUOTE_SCHEMA_VERSION,
    statuses: V2_STATUSES,
    legacyQuoteToV2,
    quoteV2ToLegacyView,
    validateQuoteV2,
    createQuoteV2,
    normalizeStatus,
    legacyStatus
  };
})(typeof window !== 'undefined' ? window : globalThis);
