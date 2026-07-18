# SQLite Money Model

Money is stored as integer cents. Percentage rates are stored as integer basis points, where `10000 = 100%` and `750 = 7.5%`.

`decimalToCents()` parses base-10 text and rounds once, half away from zero. It does not use binary multiplication or `Number.EPSILON`. `centsToDecimal()` returns an exact two-decimal string. Percentage conversion uses the same exact scaler through `percentageToBasisPoints()` and `basisPointsToPercentage()`.

Null and blank input return null. NaN, Infinity, malformed decimal input, non-integer cents, and values outside JavaScript's safe integer range are rejected. Negative conversion is supported by the pure utility; field/domain policy decides whether a negative is valid. The current calculation engine is unchanged.
