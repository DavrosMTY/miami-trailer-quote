# Quote document model

Supported `documentSchemaVersion` is `1`; future versions fail closed.

The model contains `profileId`, `sourceProfileId`, `appIdentifier`, `quoteId`, `quoteNumber`, `revision`, `status`, `createdAt`, `expirationDate`, customer/trailer/equipment snapshots, features, fees, discounts, taxes, subtotal, total, down payment, financed amount, notes, and the active branch. Version fields are `documentSchemaVersion`, `templateVersion`, `termsVersion`, `brandingVersion`, and `catalogVersion`.

Amounts must be finite numbers and collection fields must be arrays. Internal IDs, filesystem paths, AppData/SQLite details, diagnostics, and unselected customer metadata are not rendered. Historical catalog snapshots and saved totals are authoritative.

`validateQuoteDocumentModel(model)` rejects missing identity fields, invalid numeric values, invalid collections, unsupported document versions, and non-local logo URLs.
