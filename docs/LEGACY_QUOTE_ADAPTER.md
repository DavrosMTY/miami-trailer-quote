# Legacy Quote Adapter

## Files

- `www/services/quote-domain-model-v2.js`

## Functions

- `legacyQuoteToV2(quote)`
- `quoteV2ToLegacyView(quote)`
- `validateQuoteV2(quote)`
- `createQuoteV2(input)`

## Behavior

`legacyQuoteToV2()`:

- Preserves existing ids and quote numbers.
- Adds `schemaVersion: 2`.
- Normalizes missing optional arrays.
- Copies customer data into `customerSnapshot`.
- Converts equipment, features, and fees into `lineItems`.
- Copies calculation outputs into `calculations` and `totals`.
- Does not recalculate commercial totals.
- Does not mutate the source quote.
- Is idempotent for quotes that already contain `domainModel.schemaVersion === 2`.

`quoteV2ToLegacyView()`:

- Returns the current UI-compatible fields.
- Keeps `schemaVersion: 2`.
- Includes `domainModel`.
- Is intended as a compatibility view, not a permanent storage downgrade.

## Backward Compatibility

Existing persisted quotes are not migrated in bulk.

Newly saved quotes include v2 while retaining legacy fields. Older records remain readable because the UI still consumes the legacy field names.
