# SQLite Schema Design

Date: 2026-07-18  
Phase 3D.3 implements the initial production DDL. The original design remains background; the implemented names required by the phase are `quote_items`, `quote_fees`, `quote_discounts`, and `import_runs`. See `src-tauri/migrations` and `SQLITE_MIGRATIONS.md` for the authoritative implementation.

Implementation decision: `quotes.customer_id` uses `ON DELETE SET NULL` so customer removal never deletes quote history. Quote children use `ON DELETE CASCADE`. Settings use their own key/value JSON table; `app_metadata` is reserved for application lifecycle metadata.

## Conventions

- SQLite `TEXT` timestamps are UTC ISO-8601 with millisecond precision.
- Booleans are `INTEGER` constrained to `0/1`.
- JSON is canonical UTF-8 text validated in application code and, where available, with `json_valid` checks.
- Money is signed 64-bit `INTEGER` cents.
- Foreign keys are enabled for every connection.
- IDs are opaque `TEXT`; imported IDs are preserved.

Legend: PK = primary key, FK = foreign key, UQ = unique, NN = not null.

## `schema_migrations`

| Column | Type/rules | Index | Purpose |
| --- | --- | --- | --- |
| `version` | INTEGER PK, NN | PK | monotonic migration number |
| `name` | TEXT NN UQ | UQ | migration filename/name |
| `checksum` | TEXT NN | none | detect changed applied migration |
| `applied_at` | TEXT NN | none | UTC completion time |
| `app_version` | TEXT NN | none | applying application version |
| `duration_ms` | INTEGER NN default 0 | none | diagnostics |

## `app_metadata`

| Column | Type/rules | Index | Purpose |
| --- | --- | --- | --- |
| `key` | TEXT PK, NN | PK | metadata key |
| `value_json` | TEXT NN | none | typed/canonical value |
| `updated_at` | TEXT NN | none | last mutation |

Reserved keys include `provider_state`, `database_id`, `last_successful_import_id`, and `minimum_reader_schema`.

## `customers`

| Column | Type/rules | Index | Purpose |
| --- | --- | --- | --- |
| `id` | TEXT PK, NN | PK | preserved or generated `cust-*` ID |
| `first_name` | TEXT NN default `''` | search index (see below) | customer name |
| `last_name` | TEXT NN default `''` | search index | customer name |
| `business_name` | TEXT NN default `''` | search index | organization |
| `email` | TEXT NN default `''` | search index | contact snapshot/current record |
| `phone` | TEXT NN default `''` | search index | contact |
| `address_json` | TEXT nullable | none | variable structured/full address, preserving legacy shape |
| `city` | TEXT NN default `''` | none | current searchable/exportable city |
| `state` | TEXT NN default `''` | none | state |
| `postal_code` | TEXT NN default `''` | none | preserves leading zeros |
| `notes` | TEXT nullable | none | current customer notes |
| `created_at` | TEXT NN | none | creation time |
| `updated_at` | TEXT NN | index | mutation time |
| `deleted_at` | TEXT nullable | partial index optional after query evidence | soft deletion |
| `legacy_json` | TEXT nullable | none | unmapped source residue, import-only |

Search v1 should use one expression index on normalized concatenated name/business/email/phone only if query-plan tests prove `LIKE` can use it; otherwise use targeted indexes `customers(business_name COLLATE NOCASE)`, `customers(email COLLATE NOCASE)`, and `customers(phone)`. Do not create both approaches. Full-text search is out of scope.

## `quotes`

| Column | Type/rules | Index | Purpose |
| --- | --- | --- | --- |
| `id` | TEXT PK, NN | PK | preserved/generated `quote-*` ID |
| `quote_number` | TEXT NN UQ | UQ | immutable external number |
| `customer_id` | TEXT nullable FK `customers(id)` ON DELETE SET NULL | index | current relation when resolvable |
| `status` | TEXT NN | index | approved status value |
| `revision` | INTEGER NN default 1, CHECK >=1 | none | optimistic row revision, not audit history |
| `schema_version` | INTEGER NN | none | source/domain schema version |
| `currency_code` | TEXT NN default `USD` | none | money interpretation |
| `subtotal_cents` | INTEGER NN default 0 | none | canonical calculated subtotal |
| `discount_cents` | INTEGER NN default 0 | none | canonical aggregate discount magnitude |
| `tax_cents` | INTEGER NN default 0 | none | canonical tax |
| `grand_total_cents` | INTEGER NN default 0 | none | canonical final total |
| `down_payment_cents` | INTEGER nullable | none | financing amount if present |
| `financed_amount_cents` | INTEGER nullable | none | financing amount if present |
| `balance_cents` | INTEGER nullable | none | remaining balance if present |
| `customer_snapshot_json` | TEXT NN | none | immutable customer-at-quote snapshot |
| `trailer_configuration_json` | TEXT nullable | none | variable immutable configuration |
| `business_concept_json` | TEXT nullable | none | variable business concept |
| `calculation_breakdown_json` | TEXT nullable | none | explanatory calculation snapshot |
| `financing_json` | TEXT nullable | none | non-canonical financing details |
| `delivery_json` | TEXT nullable | none | delivery snapshot |
| `notes` | TEXT nullable | none | quote notes |
| `terms_json` | TEXT nullable | none | immutable terms snapshot |
| `domain_model_json` | TEXT NN | none | complete canonical v2 snapshot/compatibility envelope |
| `legacy_payload_json` | TEXT nullable | none | original legacy record for traceable import |
| `created_at` | TEXT NN | index | created time |
| `updated_at` | TEXT NN | index | changed time |
| `deleted_at` | TEXT nullable | none | future soft deletion |

Relational monetary columns and child rows are authoritative for repository queries and future writes. `domain_model_json` is the authoritative historical document snapshot returned across the compatibility boundary. They must be produced from one normalized in-memory quote in the same transaction; JSON is never independently patched. On read, optional integrity checks compare IDs, quote number, status, timestamps, and totals. A mismatch is corruption, not a merge opportunity.

## `quote_line_items`

| Column | Type/rules | Index | Purpose |
| --- | --- | --- | --- |
| `id` | TEXT PK, NN | PK | stable line ID; deterministic import ID if absent |
| `quote_id` | TEXT NN FK `quotes(id)` ON DELETE CASCADE | composite index | parent |
| `position` | INTEGER NN | UQ with quote | display/calculation order |
| `kind` | TEXT NN | none | equipment, feature, trailer, other |
| `sku` | TEXT nullable | none | historical/catalog reference |
| `description` | TEXT NN default `''` | none | snapshot description |
| `quantity` | INTEGER NN default 1, CHECK >=0 | none | quantity; fractional units require future decision |
| `unit_price_cents` | INTEGER NN default 0 | none | historical unit price |
| `line_total_cents` | INTEGER NN default 0 | none | historical line total |
| `snapshot_metadata_json` | TEXT nullable | none | catalog/options metadata |
| `created_at` | TEXT NN | none | deterministic/import or creation time |

Constraint: UQ (`quote_id`, `position`). Index: `quote_line_items(quote_id, position)`; the unique index serves both parent lookup and ordering, so no duplicate quote-only index.

## `quote_adjustments`

| Column | Type/rules | Index | Purpose |
| --- | --- | --- | --- |
| `id` | TEXT PK, NN | PK | stable adjustment ID |
| `quote_id` | TEXT NN FK `quotes(id)` ON DELETE CASCADE | composite index | parent |
| `position` | INTEGER NN | UQ with quote/kind | order |
| `kind` | TEXT NN CHECK in fee/discount/tax | composite index | semantic category |
| `label` | TEXT NN default `''` | none | snapshot label |
| `amount_cents` | INTEGER nullable | none | fixed amount magnitude/signed according to kind contract |
| `rate_basis_points` | INTEGER nullable | none | exact percentage where applicable |
| `metadata_json` | TEXT nullable | none | legacy/type-specific details |

Constraint: UQ (`quote_id`, `kind`, `position`). Index order begins with `quote_id`; no redundant quote-only index.

## `quote_attachments_metadata`

Contract only; no file operations or attachments are implemented.

| Column | Type/rules | Index | Purpose |
| --- | --- | --- | --- |
| `id` | TEXT PK, NN | PK | metadata ID |
| `quote_id` | TEXT NN FK `quotes(id)` ON DELETE CASCADE | index | parent |
| `display_name` | TEXT NN | none | safe user-facing name |
| `media_type` | TEXT nullable | none | MIME type |
| `byte_size` | INTEGER nullable CHECK >=0 | none | expected size |
| `content_hash` | TEXT nullable | none | future integrity reference |
| `storage_ref` | TEXT nullable | none | opaque future reference, never arbitrary path |
| `metadata_json` | TEXT nullable | none | extensibility |
| `created_at` | TEXT NN | none | metadata creation |

## `settings`

| Column | Type/rules | Index | Purpose |
| --- | --- | --- | --- |
| `key` | TEXT PK, NN | PK | `theme`, `colorPalette`, future allowlisted key |
| `value_json` | TEXT NN | none | canonical typed value |
| `value_type` | TEXT NN | none | string/object/number/boolean/null |
| `updated_at` | TEXT NN | none | mutation time |

The primary key is the required settings-by-key index.

## `quote_counters`

| Column | Type/rules | Index | Purpose |
| --- | --- | --- | --- |
| `counter_name` | TEXT NN | composite PK | e.g. `MIA` |
| `year` | INTEGER NN | composite PK | calendar year |
| `last_sequence` | INTEGER NN default 0 CHECK >=0 | none | last allocated number |
| `updated_at` | TEXT NN | none | diagnostics |

Primary key (`counter_name`, `year`). Future allocation runs inside the same immediate write transaction as quote insertion, increments with `UPDATE ... RETURNING` or equivalent guarded logic, formats `MIA-YYYY-NNNN`, and relies on `quotes.quote_number` UQ as the final invariant. Imported max sequence wins over a stale stored counter.

## `data_imports`

| Column | Type/rules | Index | Purpose |
| --- | --- | --- | --- |
| `id` | TEXT PK, NN | PK | import attempt ID |
| `source_type` | TEXT NN | UQ with fingerprint | localStorage source |
| `source_fingerprint` | TEXT NN | UQ with source | idempotency without raw PII |
| `source_schema` | TEXT nullable | none | detected legacy/v2 shape |
| `state` | TEXT NN CHECK allowlist | index | lifecycle state |
| `started_at` | TEXT NN | none | start |
| `completed_at` | TEXT nullable | none | finish |
| `source_counts_json` | TEXT NN | none | source metrics |
| `destination_counts_json` | TEXT nullable | none | validation metrics |
| `warning_count` | INTEGER NN default 0 | none | diagnostics |
| `rejected_count` | INTEGER NN default 0 | none | diagnostics |
| `report_json` | TEXT nullable | none | redacted report |
| `backup_ref` | TEXT nullable | none | opaque backup manifest reference |
| `error_code` | TEXT nullable | none | controlled failure code |

Allowed states: `not_started`, `running`, `completed`, `completed_with_warnings`, `failed`, `rolled_back`. UQ (`source_type`, `source_fingerprint`) prevents completed source replay; retry creates/updates according to an explicit attempt policy.

## `migration_events`

This table is justified for recovery diagnostics without customer payloads.

| Column | Type/rules | Index | Purpose |
| --- | --- | --- | --- |
| `id` | INTEGER PK autoincrement | PK | ordering |
| `import_id` | TEXT nullable FK `data_imports(id)` ON DELETE SET NULL | index | related import |
| `event_type` | TEXT NN | none | controlled event code |
| `severity` | TEXT NN | none | info/warning/error |
| `entity_type` | TEXT nullable | none | customer/quote/setting |
| `entity_ref_hash` | TEXT nullable | none | non-PII correlation |
| `details_json` | TEXT nullable | none | redacted structured detail |
| `created_at` | TEXT NN | none | event time |

## Query-driven indexes

- `quotes.quote_number` unique index: exact quote lookup.
- `quotes(customer_id, created_at DESC)`: customer history; also serves customer-only filtering.
- `quotes(status, updated_at DESC)`: status dashboard.
- `quotes(created_at DESC)` and `quotes(updated_at DESC)`: global recent/changed lists; add both only after query-plan validation because the composite status/customer indexes do not serve global order.
- line/adjustment unique composite indexes described above.
- settings PK lookup.
- customer indexes selected after measuring actual prefix/exact search. Substring `%term%` will not benefit from ordinary B-tree indexes.

## IDs and revisions

New customer IDs: `cust-<uuid-v4>`; quote IDs: `quote-<uuid-v4>`. UUIDs are generated in application code using a cryptographically secure source. Imported IDs are preserved exactly when unique and non-empty; missing IDs receive new IDs and a redacted mapping in the import report. Quote numbers remain `MIA-YYYY-NNNN`; imported numbers are preserved. `revision` starts at 1 and increments on successful compare-and-swap updates. It does not create historical quote revisions.

## Money conversion contract

Conceptual functions:

```text
decimalToCents(value):
  null/undefined/blank -> null when field nullable, otherwise validation error/default only by field policy
  parse a base-10 decimal string (never binary multiply as the canonical algorithm)
  round once to two decimal places using half-away-from-zero
  return signed 64-bit integer cents or error on non-finite/out-of-range input

centsToDecimal(value):
  null -> null
  integer -> exact two-decimal string/decimal value at the service boundary
```

Negative values are allowed only where the domain explicitly permits them; discounts should normally store a non-negative magnitude and derive subtraction from `kind`. Reject absolute values above JavaScript's safe integer range until a BigInt/decimal boundary is adopted, even though SQLite can hold larger 64-bit integers. Convert each legacy source amount once from its original decimal representation; do not round unit price, calculate with rounded decimals, and round again. Imported explicit totals are preserved, and discrepancies against recomputation become warnings or rejection according to the approved tolerance. The calculation engine remains unchanged in this phase.
