# SQLite Migration and LocalStorage Import Strategy

Date: 2026-07-18  
Design only.

## SQL schema migrations

Migration assets will be immutable, ordered resources such as:

```text
001_initial_schema.sql
002_add_quote_indexes.sql
003_add_import_tracking.sql
```

The runner discovers the current version from `schema_migrations`, compares the embedded ordered manifest and checksums, and executes only the contiguous unapplied suffix. Each migration runs in its own transaction, including its `schema_migrations` insert. Foreign keys and integrity checks are enabled. Any statement failure rolls back that migration, records only a redacted external/bootstrap error if the table transaction cannot persist it, and prevents repository opening.

Applied filename/checksum mismatches, gaps, a database schema newer than the application's maximum reader version, or a `minimum_reader_schema` above support result in `migration_required`, not best-effort access. SQLite down migrations are not the primary rollback mechanism because many schema changes are lossy; restore the verified pre-migration database backup. Reversible migrations may provide reviewed down scripts for development only.

Before the first pending migration, close active repository work, checkpoint WAL if used, create a consistent backup, hash it, and record schema/app versions in a manifest. Never rely only on comments or SQLite `user_version`; `schema_migrations` plus checksums is authoritative. `user_version` may mirror the latest version for diagnostics.

## LocalStorage import sources

- `miami-trailer-quote-storage-v1`: customers, quotes, counters.
- `miami-trailer-quote-theme-v2`: theme; legacy theme key is a compatibility fallback only.
- `miami-trailer-quote-color-palette-v1`: palette JSON.

The import is automatic on first eligible SQLite initialization, but activation is gated by verification. It is non-destructive: source keys remain unchanged and read-only during the retention window.

## Import lifecycle

1. Capture raw source values and a manifest in a protected backup.
2. Calculate a source fingerprint from key names, byte lengths, and cryptographic hashes of canonical/raw values; do not store raw values in `data_imports`.
3. If a completed import with the same fingerprint exists, verify activation and skip.
4. Insert an attempt as `not_started`, then set `running` inside the import transaction.
5. Parse, classify legacy/v2 records, normalize, validate, and stage in memory or temporary transaction tables.
6. Insert customers, quotes, children, settings, and counters in one transaction.
7. Compute destination metrics inside the same consistent read and produce the redacted report.
8. Commit only if hard invariants pass; set `completed` or `completed_with_warnings` and atomically set the SQLite activation marker.
9. On hard failure, roll back all imported business rows and record `failed` in a separate safe transaction. Never activate.

`rolled_back` means a previously committed import was deliberately reversed/restored through the recovery workflow, not merely that a failed transaction rolled back.

## Record handling policy

| Condition | Policy |
| --- | --- |
| Invalid top-level app-store JSON | hard fail; preserve raw snapshot; no blank import |
| Invalid theme/palette | import other valid sources; warning; preserve raw source |
| Duplicate customer ID with identical canonical content | deduplicate; warning |
| Duplicate customer ID with conflicting content | hard fail pending deterministic human-reviewed rule |
| Duplicate quote ID or quote number with identical canonical content | deduplicate; warning |
| Duplicate quote ID/number with conflict | hard fail; never renumber silently |
| Missing customer/quote ID | generate UUID ID; record hashed mapping and warning |
| Legacy quote | adapt through the existing v2 adapter, retain original payload, validate v2 |
| V2 quote | validate and preserve its domain snapshot; do not reprice from catalog |
| Partially valid record | accept only if required invariants and money/timestamp policy pass; otherwise reject entire record |
| Missing customer relation | preserve quote snapshot, set nullable `customer_id`, warning |
| Invalid timestamp | use deterministic import timestamp only for operational column, retain original in legacy JSON, warning; required historical date ambiguity may reject |
| Non-convertible money | reject quote; no zero substitution |
| Counter stale/missing | set each year to max(stored sequence, parsed maximum quote number); warning on repair |

The default success policy is strict: rejected business records make the import fail and prevent activation. `completed_with_warnings` is reserved for non-lossy repairs/deduplication where all source business records remain represented. Relaxing this requires human approval.

## Required verification

Before activation, report and compare:

- source and destination customer counts, including deduplicated/soft-deleted classification;
- source and destination quote counts;
- exact integer-cent sum of quote grand totals, overall and optionally by currency/status;
- set equality for preserved customer IDs and quote IDs, excluding explicitly mapped missing IDs;
- set equality for quote numbers;
- canonical per-record hashes for stable business fields and snapshots;
- source/destination counter values versus maximum parsed sequence;
- settings source/destination hashes;
- warning and rejected counts;
- foreign-key violations and `PRAGMA integrity_check` result.

Hard success invariants: no rejected records, no duplicate destination IDs/numbers, count reconciliation explained exactly, quote-number set equality, cent-total equality, all required hashes equal, zero FK violations, and successful integrity check.

## Diagnostic report

The report contains import ID, source fingerprint, timestamps, app/schema versions, counts, total cents, warning/rejection counts, controlled codes, entity type, and hashed entity references. It must not contain customer names, emails, phones, addresses, notes, raw quotes, raw LocalStorage, or full filesystem paths. Detailed recoverable source data belongs only in the protected backup.

## Concurrency and idempotency

Use a single initialization lock and SQLite write transaction. The unique source fingerprint blocks replay. A stale `running` attempt is not resumed blindly: inspect transaction outcome and activation marker, then mark/retry safely. Quote-number allocation is disabled during import except for missing quote numbers under an explicitly approved policy; existing numbers win.
# Actualización fase 3D.4

La migración 003 amplía `import_runs` con versión, estado, conteos, checksum y métricas de resultado. La importación localStorage se prepara mediante lecturas, se ejecuta en un solo lote y se verifica después. No activa SQLite como provider.
# Activation verification addendum

Migration/import completion is not sufficient for provider activation. The activation gate additionally checks compatible migration checksums, abandoned runs, entity counts, quote totals/numbers, counters, and settings before recommending SQLite.
# Activation boundary

Completed and verified fingerprints are not imported again. After activation, localStorage is retained but business writes and reads are exclusively SQLite; reverse import is prohibited.
