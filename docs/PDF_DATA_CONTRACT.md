# PDF Data Contract

PDF generation is not implemented or changed in this phase.

Future PDF templates should consume Quote v2 snapshots and totals.

## Required Data

- Company information.
- Customer snapshot.
- Quote number.
- Status/revision.
- Seller.
- Branch.
- Trailer configuration.
- Business concept.
- Itemized line items.
- Discounts, fees, taxes, and manual adjustments.
- Totals.
- Payment terms.
- Delivery information.
- Warranty/terms.
- Notes.
- Signature placeholders.
- Layout/floor-plan references.
- Attachment metadata references.

## Rule

The PDF must not recalculate prices.

It should consume:

- `lineItems`
- `adjustments`
- `calculations`
- `totals`
- `terms`

as already persisted on the quote.
