(function (root) {
  const DEFAULT_RULES = {
    currency: 'USD',
    taxEnabled: true,
    taxRate: 0,
    allowDiscountGreaterThanSubtotal: false,
    downPayment: { type: 'fixed', value: 0 },
    roundingDecimals: 2
  };

  function toNumber(value) {
    const n = Number(value);
    return Number.isFinite(n) ? n : 0;
  }

  function toCents(value) {
    return Math.round(toNumber(value) * 100);
  }

  function fromCents(cents) {
    return Math.round(toNumber(cents)) / 100;
  }

  function clampNonNegativeCents(cents) {
    return Math.max(0, Math.round(toNumber(cents)));
  }

  function normalizeQuantity(value) {
    const n = toNumber(value);
    return n > 0 ? n : 0;
  }

  function normalizeRate(value) {
    return Math.max(0, toNumber(value));
  }

  function lineSubtotalCents(item) {
    if (!item || item.active === false || item._active === false) return 0;
    const qty = normalizeQuantity(item.quantity ?? item.qty ?? 1);
    const unit = toCents(item.unitPrice ?? item.price ?? item.provisionalPrice ?? item.amount ?? 0);
    return clampNonNegativeCents(unit * qty);
  }

  function listSubtotalCents(items) {
    return (Array.isArray(items) ? items : []).reduce((sum, item) => sum + lineSubtotalCents(item), 0);
  }

  function calculateBasePrice(input = {}) {
    return fromCents(clampNonNegativeCents(toCents(input.basePrice ?? input.trailer?.basePrice ?? input.trailer?.price ?? 0)));
  }

  function calculateEquipmentSubtotal(input = {}) {
    return fromCents(listSubtotalCents(input.equipment));
  }

  function calculateAdditionalFeaturesSubtotal(input = {}) {
    return fromCents(listSubtotalCents(input.additionalFeatures));
  }

  function feeAmountCents(fee, baseCents) {
    if (!fee || fee.active === false || fee._active === false) return 0;
    const qty = normalizeQuantity(fee.quantity ?? fee.qty ?? 1);
    const type = String(fee.type || fee.valueType || 'fixed').toLowerCase();
    const value = toNumber(fee.value ?? fee.amount ?? fee.price ?? fee.unitPrice ?? 0);
    if (type === 'percentage' || type === 'percent') {
      return clampNonNegativeCents(baseCents * (normalizeRate(value) / 100) * qty);
    }
    return clampNonNegativeCents(toCents(value) * qty);
  }

  function calculateFeesSubtotal(input = {}) {
    const baseCents = toCents(input.feeBase ?? input.grossSubtotal ?? 0);
    const feesCents = (Array.isArray(input.fees) ? input.fees : []).reduce((sum, fee) => sum + feeAmountCents(fee, baseCents), 0);
    return fromCents(feesCents);
  }

  function discountAmountCents(discount, subtotalCents) {
    if (!discount || discount.active === false || discount._active === false) return 0;
    const type = String(discount.type || discount.valueType || 'fixed').toLowerCase();
    const value = toNumber(discount.value ?? discount.amount ?? discount.price ?? 0);
    if (type === 'percentage' || type === 'percent') {
      return clampNonNegativeCents(subtotalCents * (normalizeRate(value) / 100));
    }
    return clampNonNegativeCents(toCents(value));
  }

  function calculateDiscount(input = {}, rules = DEFAULT_RULES) {
    const subtotalCents = toCents(input.subtotal ?? input.grossSubtotal ?? 0);
    const discounts = Array.isArray(input.discounts) ? input.discounts : [];
    const requested = discounts.reduce((sum, discount) => sum + discountAmountCents(discount, subtotalCents), 0);
    const capped = rules.allowDiscountGreaterThanSubtotal ? requested : Math.min(requested, Math.max(0, subtotalCents));
    return fromCents(capped);
  }

  function calculateTaxableSubtotal(input = {}) {
    const grossCents = toCents(input.grossSubtotal ?? 0);
    const discountCents = toCents(input.discountTotal ?? 0);
    return fromCents(clampNonNegativeCents(grossCents - discountCents));
  }

  function calculateTax(input = {}, rules = DEFAULT_RULES) {
    const taxEnabled = input.taxEnabled ?? rules.taxEnabled;
    if (!taxEnabled) return 0;
    const rate = normalizeRate(input.taxRate ?? rules.taxRate);
    return fromCents(toCents(input.taxableSubtotal ?? 0) * (rate / 100));
  }

  function calculateQuoteTotal(input = {}) {
    return fromCents(clampNonNegativeCents(toCents(input.taxableSubtotal ?? 0) + toCents(input.taxTotal ?? 0)));
  }

  function calculateDownPayment(input = {}, rules = DEFAULT_RULES) {
    const finalTotalCents = toCents(input.finalTotal ?? 0);
    const dp = input.downPayment || rules.downPayment || {};
    const type = String(dp.type || dp.valueType || 'fixed').toLowerCase();
    const value = toNumber(dp.value ?? dp.amount ?? 0);
    const requested = (type === 'percentage' || type === 'percent')
      ? clampNonNegativeCents(finalTotalCents * (normalizeRate(value) / 100))
      : clampNonNegativeCents(toCents(value));
    return fromCents(Math.min(requested, Math.max(0, finalTotalCents)));
  }

  function calculateRemainingBalance(input = {}) {
    return fromCents(clampNonNegativeCents(toCents(input.finalTotal ?? 0) - toCents(input.downPayment ?? 0)));
  }

  function calculateQuote(input = {}, rules = {}) {
    const mergedRules = { ...DEFAULT_RULES, ...(rules || {}) };
    mergedRules.downPayment = { ...DEFAULT_RULES.downPayment, ...(rules.downPayment || {}) };

    const basePrice = calculateBasePrice(input);
    const equipmentSubtotal = calculateEquipmentSubtotal(input);
    const additionalFeaturesSubtotal = calculateAdditionalFeaturesSubtotal(input);
    const laborSubtotal = fromCents(listSubtotalCents(input.labor || input.installation || []));
    const deliverySubtotal = fromCents(listSubtotalCents(input.delivery || []));
    const grossBeforeFees = fromCents(toCents(basePrice) + toCents(equipmentSubtotal) + toCents(additionalFeaturesSubtotal) + toCents(laborSubtotal) + toCents(deliverySubtotal));
    const feesSubtotal = calculateFeesSubtotal({ fees: input.fees, feeBase: grossBeforeFees });
    const grossSubtotal = fromCents(toCents(grossBeforeFees) + toCents(feesSubtotal));
    const discountTotal = calculateDiscount({ discounts: input.discounts, grossSubtotal }, mergedRules);
    const taxableSubtotal = calculateTaxableSubtotal({ grossSubtotal, discountTotal });
    const taxTotal = calculateTax({
      taxableSubtotal,
      taxEnabled: input.taxEnabled,
      taxRate: input.taxRate
    }, mergedRules);
    const finalTotal = calculateQuoteTotal({ taxableSubtotal, taxTotal });
    const downPayment = calculateDownPayment({ finalTotal, downPayment: input.downPayment }, mergedRules);
    const remainingBalance = calculateRemainingBalance({ finalTotal, downPayment });

    return {
      currency: mergedRules.currency,
      basePrice,
      equipmentSubtotal,
      additionalFeaturesSubtotal,
      laborSubtotal,
      deliverySubtotal,
      feesSubtotal,
      grossSubtotal,
      discountTotal,
      taxableSubtotal,
      taxTotal,
      finalTotal,
      downPayment,
      remainingBalance
    };
  }

  const api = {
    DEFAULT_RULES,
    calculateBasePrice,
    calculateEquipmentSubtotal,
    calculateAdditionalFeaturesSubtotal,
    calculateFeesSubtotal,
    calculateDiscount,
    calculateTaxableSubtotal,
    calculateTax,
    calculateQuoteTotal,
    calculateDownPayment,
    calculateRemainingBalance,
    calculateQuote
  };

  root.quoteCalculationEngine = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
