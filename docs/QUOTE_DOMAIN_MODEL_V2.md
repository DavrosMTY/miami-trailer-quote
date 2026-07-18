# Quote Domain Model v2

Date: 2026-07-17

Branch: `feature/quote-domain-model-v2`

## Scope

This phase defines and integrates a stable quote domain model without changing the visual Quote Builder, catalog, pricing rules, PDF output, SQLite, updater, or languages.

New quotes now keep the current legacy view fields and also include:

```js
schemaVersion: 2
domainModel: { schemaVersion: 2, ... }
```

Existing quotes without `schemaVersion` remain readable through the legacy service fields.

## Current Legacy Quote Audit

| Field | Type | Required | Source | Snapshot or live reference | Used by UI | Used by calculations | Used by printing | Risk | Proposed v2 destination |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `id` | string | yes | service | stable id | yes | no | yes | missing id in legacy import | `id` |
| `quoteNumber` | string | yes | service counter | stable id | yes | no | yes | duplicate if counter corrupted | `quoteNumber` |
| `createdAt` | ISO string | yes | service | snapshot | yes | no | yes | invalid date | `timestamps.createdAt` |
| `updatedAt` | ISO string | yes | service | snapshot | yes | no | yes | invalid date | `timestamps.updatedAt` |
| `expirationDate` | ISO string | no | service | snapshot | yes | no | yes | absent in old data | `timestamps.expirationDate` |
| `status` | string | yes | UI/service | snapshot | yes | no | yes | mixed casing | `status` |
| `customer` | object | yes | customer form | snapshot | yes | validation | yes | customer edits can differ later | `customer.customerId`, `customer.customerSnapshot` |
| `seller` | string | no | UI | snapshot | yes | no | yes | string only | `seller.name` |
| `branch` | string | yes | active branch | snapshot/ref code | yes | pricing context | yes | currently mostly MIA | `branch.code` |
| `trailerConfiguration` | object | no | UI state | snapshot | yes | no | yes | partial dimensions | `trailer` |
| `businessConcept` | object | no | customer/quote | snapshot | yes | no | yes | name-only often | `businessConcept` |
| `equipment` | array | no | live items | snapshot | yes | input snapshot | yes | missing category/dimensions/version | `lineItems[type=equipment]` |
| `additionalFeatures` | array | no | UI | snapshot | yes | input snapshot | yes | currently empty often | `lineItems[type=additional-feature]` |
| `fees` | array | no | live fees | snapshot | yes | input snapshot | yes | duplicated as line items/adjustments | `lineItems[type=fee]`, `adjustments.fees` |
| `discounts` | array | no | pricing controls | snapshot | yes | input snapshot | yes | fixed/percentage mix | `adjustments.discounts` |
| `taxes` | object | no | pricing controls | snapshot | yes | input snapshot | yes | includes down payment and finance fee | `adjustments.taxes`, `financing` |
| `calculationBreakdown` | object | yes | quote engine | snapshot | yes | output | yes | must not be recalculated by PDF | `calculations` |
| `finalTotal` | number | yes | quote engine | snapshot | yes | output | yes | floating decimal | `totals.grandTotal` |
| `downPayment` | number | no | quote engine | snapshot | yes | output | yes | floating decimal | `totals.downPayment` |
| `remainingBalance` | number | no | quote engine | snapshot | yes | output | yes | floating decimal | `totals.balance` |
| `notes` | string | no | customer/quote | snapshot | yes | no | optional | mixed customer/internal meaning | `notes.internal`, `notes.customer` |
| `termsAndConditions` | array | no | catalog service | snapshot | yes | no | yes | may follow live catalog if not saved | `terms` |
| `_runtime.liveItems` | array | no | UI runtime | transient snapshot | no direct | no | no | internal only | not promoted; may inform future layout |
| `_runtime.liveFees` | array | no | UI runtime | transient snapshot | no direct | no | no | internal only | not promoted |

## Final v2 Shape

```text
quote
├── schemaVersion
├── id
├── quoteNumber
├── status
├── revision
├── customer
│   ├── customerId
│   └── customerSnapshot
├── seller
├── branch
├── businessConcept
├── trailer
├── lineItems
├── adjustments
├── delivery
├── financing
├── calculations
├── totals
├── notes
├── terms
├── attachments
├── presentation
├── metadata
└── timestamps
```

## Required Fields

- `schemaVersion`
- `id`
- `quoteNumber`
- `status`
- `revision`
- `timestamps.createdAt`
- `timestamps.updatedAt`

## Monetary Strategy

For this phase, v2 preserves the current normalized decimal-number strategy used by the quote engine and rounds model-derived values to two decimals.

The calculation engine remains the source of truth. No commercial calculations were changed.

Recommended future SQLite phase:

- Store integer cents for persisted monetary columns.
- Keep original decimal values in quote snapshot JSON during migration.
- Add comparison tests to prove totals do not change.

## Statuses

Current legacy statuses:

- `Draft`
- `Sent`
- `Viewed`
- `Approved`
- `Rejected`
- `Expired`
- `Converted to Sale`

v2 statuses:

- `draft`
- `prepared`
- `sent`
- `viewed`
- `accepted`
- `rejected`
- `expired`
- `cancelled`
- `converted`

`prepared` and `cancelled` are reserved near-term states. Full status workflow was not implemented in this phase.

## Revision

`revision` is a positive integer and starts at `1`.

Full revision history is not implemented yet. The model is prepared for it through `revision`, `metadata`, and future history tables.

## Attachments

Attachments are metadata only:

- `id`
- `type`
- `filename`
- `mimeType`
- `size`
- `storageReference`
- `createdAt`
- `description`

No files are stored in localStorage. No filesystem plugin was added.
