(function (root) {
  'use strict';
  const MAX_SAFE = BigInt(Number.MAX_SAFE_INTEGER);

  function scaledInteger(value, scale) {
    if (value == null || value === '') return null;
    if (typeof value === 'number' && !Number.isFinite(value)) throw new TypeError('Value must be finite.');
    const text = String(value).trim();
    const match = /^([+-]?)(\d+)(?:\.(\d+))?$/.exec(text);
    if (!match) throw new TypeError('Value must be a base-10 decimal.');
    const negative = match[1] === '-';
    const fraction = match[3] || '';
    const kept = (fraction + '0'.repeat(scale)).slice(0, scale);
    const discarded = fraction.slice(scale);
    let result = BigInt(match[2]) * (10n ** BigInt(scale)) + BigInt(kept || '0');
    if (discarded[0] >= '5') result += 1n;
    if (negative) result = -result;
    if (result > MAX_SAFE || result < -MAX_SAFE) throw new RangeError('Scaled value exceeds JavaScript safe integer range.');
    return Number(result);
  }

  function decimalToCents(value) { return scaledInteger(value, 2); }
  function percentageToBasisPoints(value) { return scaledInteger(value, 2); }
  function centsToDecimal(value) {
    if (value == null) return null;
    if (!Number.isSafeInteger(value)) throw new TypeError('Cents must be a safe integer.');
    const sign = value < 0 ? '-' : '';
    const absolute = Math.abs(value);
    return `${sign}${Math.floor(absolute / 100)}.${String(absolute % 100).padStart(2, '0')}`;
  }
  function basisPointsToPercentage(value) { return centsToDecimal(value); }

  const api = Object.freeze({ decimalToCents, centsToDecimal, percentageToBasisPoints, basisPointsToPercentage });
  root.sqliteMoney = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
