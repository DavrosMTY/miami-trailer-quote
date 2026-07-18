# Quote Schema v2

## Customer

```js
customer: {
  customerId: string | null,
  customerSnapshot: {
    id,
    firstName,
    lastName,
    name,
    businessName,
    email,
    phone,
    address,
    city,
    state,
    zipCode,
    preferredLanguage,
    foodConcept,
    numberOfWorkers,
    financingInterest,
    notes
  }
}
```

`customerId` is a reference. `customerSnapshot` is historical and must not change automatically when the customer record changes.

## Trailer

```js
trailer: {
  trailerSize,
  baseModel,
  width,
  length,
  axles,
  serviceWindows,
  doors,
  exteriorFinish,
  interiorFinish,
  electricalPackage,
  gasPackage,
  plumbingPackage,
  ventilation,
  fireSuppression,
  tanks,
  power,
  customizations,
  legacy
}
```

No commercial options were added. Unknown current fields remain under `legacy`.

## Line Items

Supported types:

- `base-trailer`
- `equipment`
- `additional-feature`
- `service`
- `delivery`
- `fee`
- `discount`
- `credit`
- `other`

Shape:

```js
{
  id,
  type,
  catalogItemId,
  code,
  sku,
  name,
  description,
  quantity,
  unitPrice,
  subtotal,
  taxable,
  discountable,
  source,
  snapshot: {
    category,
    dimensions,
    priceSource,
    catalogVersion,
    capturedAt
  },
  sortOrder,
  notes,
  active
}
```

## Adjustments

```js
adjustments: {
  discounts: [],
  credits: [],
  fees: [],
  taxes: [],
  manualAdjustments: []
}
```

## Totals

```js
totals: {
  subtotal,
  equipmentTotal,
  featuresTotal,
  deliveryTotal,
  feeTotal,
  discountTotal,
  taxableSubtotal,
  taxTotal,
  grandTotal,
  downPayment,
  financedAmount,
  balance
}
```

Totals are copied from the calculation engine result. PDF and print should consume these values and must not recalculate prices.

## Validation Levels

Validator output:

```js
{
  ok,
  fatal: [],
  errors: [],
  warnings: []
}
```

- Fatal: unsupported schema version.
- Recoverable errors: missing id, quote number, invalid status, invalid money.
- Warnings: missing optional snapshots or incomplete future metadata.
