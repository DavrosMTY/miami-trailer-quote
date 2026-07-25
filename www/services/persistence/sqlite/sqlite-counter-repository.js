(function (root) {
  'use strict';
  function createSqliteCounterRepository(db) {
    return {
      async getNextQuoteNumber(year = new Date().getUTCFullYear(), maxAttempts = 5) {
        if (!Number.isInteger(year) || year < 2000 || year > 9999) throw new TypeError('Counter year is invalid.');
        for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
          const rows = await db.select('INSERT INTO quote_counters (year,sequence,updated_at) VALUES ($1,1,$2) ON CONFLICT(year) DO UPDATE SET sequence=sequence+1,updated_at=excluded.updated_at RETURNING sequence', [year, new Date().toISOString()]);
          const prefix = root.appProfile?.quotePrefix || 'MIA';
          const digits = root.appProfile?.businessRules?.quoteSequenceDigits || 4;
          const number = `${prefix}-${year}-${String(rows[0].sequence).padStart(digits, '0')}`;
          const collision = await db.select('SELECT id FROM quotes WHERE quote_number = $1', [number]);
          if (!collision.length) return number;
        }
        throw new Error('QUOTE_NUMBER_COLLISION_RETRY_EXHAUSTED');
      }
    };
  }
  root.createSqliteCounterRepository = createSqliteCounterRepository;
  if (typeof module !== 'undefined' && module.exports) module.exports = { createSqliteCounterRepository };
})(typeof window !== 'undefined' ? window : globalThis);
