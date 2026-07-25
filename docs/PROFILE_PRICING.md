# Profile pricing

Readable decimal values live in profile JSON. Runtime consumers normalize them with the existing `decimalToCents` function. Negative, imprecise or unsafe values fail build validation.

Services provide configuration only; `quote-calculation-engine.js` remains the sole calculation implementation.
