# SQLite Repositories

Date: 2026-07-18 — Phase 3D.3

`createSqliteRepositoryProvider()` builds an isolated async SQLite provider with customer, quote, settings, metadata, and counter repositories. It is loaded but never assigned to `window.persistenceProvider`; LocalStorage remains active.

Customer operations implement list/get/create/update/upsert/soft-delete/restore/search with bound values. `customers.deleted_at` preserves the existing soft-delete contract.

Quote operations implement list/get/create/update/upsert/delete/duplicate/search/filter. Parent and child writes share one native transaction. `full_snapshot_json` preserves the complete input, including schema-v2 and legacy residue, and reads never consult or recalculate from the live catalog. Monetary columns and child rows are written from the same snapshot transaction.

Deleting a quote cascades to items, fees, and discounts. Deleting a customer is soft deletion; the relational FK uses `ON DELETE SET NULL` so a future hard deletion cannot delete historical quotes.

Settings use a dedicated `settings` key/value JSON table. `app_metadata` remains reserved for schema/provider/import/application data state. Theme and palette continue using LocalStorage during this phase.
