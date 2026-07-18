# SQLite Persistence Architecture

Date: 2026-07-18  
Status: design only; no plugin, database, repository, migration, or provider change is implemented.

## Decision summary

The future desktop provider will use one SQLite database named `miami-trailer-quote.db` in the current Windows user's Tauri application-data directory. Tauri must resolve that directory at runtime from the application data base directory; no absolute development or installation path may be embedded.

Logical path:

```text
appDataDir()/miami-trailer-quote.db
```

For identifier `com.miamitrailer.quote`, the exact physical path is owned by Tauri/Windows and must be logged only in redacted diagnostic form. Each Windows user receives a separate database. An application update preserves the data directory. Uninstall behavior depends on the installer and Windows cleanup choices; the product must not promise deletion or retention, so backup/export is required before uninstall. The database must never live in Program Files, the install directory, Git, `www`, `src-tauri`, temp, or a development path.

## Audited data matrix

| Entity | Current source | Shape/version | Estimated cardinality | Required retention | SQLite destination | Migration risk |
| --- | --- | --- | --- | --- | --- | --- |
| Application store | `miami-trailer-quote-storage-v1` | object v1 | 1 per WebView profile | Until import is verified and retention expires | import source only; metadata in `data_imports` | invalid JSON, profile mismatch |
| Customers | app-store `customers[]` | unversioned records | tens to low thousands | business lifetime; soft-deleted rows included | `customers` | missing/duplicate IDs, optional contacts |
| Quotes | app-store `quotes[]` | legacy; newer records also have `schemaVersion: 2` and `domainModel` | tens to tens of thousands | indefinite historical/audit retention | `quotes`, `quote_line_items`, `quote_adjustments` | mixed schemas, historical snapshot fidelity |
| Quote line snapshots | quote equipment/features/domain model | arrays/objects inside quote | 1-100 per quote | same as quote | `quote_line_items` plus snapshot JSON | inconsistent legacy shapes/SKUs |
| Quote adjustments | fees/discounts/taxes | arrays/objects inside quote | 0-20 per quote | same as quote | `quote_adjustments` | sign and calculation semantics |
| Quote customer snapshot | quote `customer` / v2 customer wrapper | legacy/v2 JSON | 1 per quote | immutable with quote | `quotes.customer_snapshot_json`; `customer_id` link when valid | customer may be absent/deleted |
| Counter | app-store `counters` | `{quoteYear, quoteSequence}` | 1 active value | preserve at cutover; then transactional | `quote_counters` | stale counter or numbers ahead of counter |
| Theme | `miami-trailer-quote-theme-v2` plus legacy theme key | text | 0-1 | user preference | `settings` key `theme` | low; legacy precedence |
| Color palette | `miami-trailer-quote-color-palette-v1` | JSON | 0-1 | user preference | `settings` key `colorPalette` | malformed JSON |
| Import audit | none durable | n/a | one row per attempt | diagnostic retention | `data_imports`, `migration_events` | sensitive diagnostics if overlogged |
| Attachment metadata | v2 future array | contract only | currently near zero | same as quote when introduced | `quote_attachments_metadata` | must not imply file persistence |

Customer fields currently normalized are `id`, `firstName`, `lastName`, `businessName`, `email`, `phone`, `address`, `city`, `state`, `zip`, `notes`, `createdAt`, `updatedAt`, and `deletedAt`. Only `id` is enforced by the repository; the service supplies timestamps and strings. Quote validation requires v2 schema version, `id`, `quoteNumber`, valid status, and timestamps; customer snapshot absence is a warning. Current statuses are Draft, Sent, Viewed, Approved, Rejected, Expired, and Converted to Sale.

## Component boundary

```text
UI -> async services -> repository contracts -> provider state machine
                                      |-> LocalStorage adapter (current/import source)
                                      `-> SQLite repository (future active provider)
```

The repository interfaces remain async. SQLite is selected only after the database opens, migrations complete, import validates, and a durable activation marker is committed. LocalStorage then becomes a time-limited, read-only recovery source.

## Provider state machine

| State | Meaning | Writes allowed |
| --- | --- | --- |
| `localStorage` | pre-migration or explicitly recovered legacy operation | localStorage only |
| `sqlite_initializing` | open, migration, import, or validation in progress | SQLite transaction only; UI business writes blocked/queued |
| `sqlite_active` | compatible schema and activation marker | SQLite only |
| `sqlite_failed_fallback` | safe failure before any post-cutover SQLite-only writes | localStorage only, with visible warning |
| `migration_required` | DB newer/incompatible or required migration cannot run | none until recovery/upgrade decision |

Recommended strategy: one-time import, validation, atomic activation, then read-only LocalStorage retention. Do not use permanent dual-write. Dual-write creates ordering, partial-failure, and reconciliation ambiguity. Fallback is safe only before activation or when the system can prove no SQLite-only write occurred. After activation, silently returning to stale LocalStorage is dangerous and must be replaced by recovery/read-only mode.

## Location and lifecycle

- Resolve with the Tauri path API/application data base directory and join the fixed filename.
- Create only the application-specific directory, with normal current-user access.
- Updates reuse the same identifier and directory, then migrate schema before repository use.
- Uninstall must not be treated as backup. Provide explicit export/backup guidance in phase 3D.6.
- Avoid logging the full Windows username/path.
- Expected permission risks are unavailable/roaming/redirection-controlled folders, disk full, antivirus locks, concurrent process locks, and corporate profile policies. Surface controlled errors; never fall back to an arbitrary writable directory.

## Relationships and retention

- `customers 1 -> many quotes`; `quotes.customer_id` is nullable to preserve orphaned historical snapshots.
- `quotes 1 -> many quote_line_items`, `quote_adjustments`, and future attachment metadata.
- Deletes should be soft for customers and quotes. Child snapshots follow quote retention, not current catalog/customer mutations.
- No `quote_revisions` table is proposed now: current data has no independent immutable revision history. `quotes.revision` supports optimistic versioning; a revision table should be added only with an approved audit/history requirement.

## Human approval gates

1. Confirm application-data directory semantics and uninstall retention on installed Windows QA.
2. Approve monetary conversion/rejection policy for ambiguous legacy values.
3. Approve retention: suggested 30 days or last 5 pre-migration backups, whichever is greater.
4. Approve whether fallback after activation is recovery-only (recommended).
5. Approve attachment metadata fields before real attachments are introduced.
