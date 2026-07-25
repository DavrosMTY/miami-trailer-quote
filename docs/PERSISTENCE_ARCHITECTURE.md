# Persistence Architecture

> White-label 4A: production SQLite obtains its relative database filename and quote prefix from the validated immutable active profile. The Tauri compile-time identifier owns the AppData namespace; no migration, provider-selection, backup or recovery policy changed. See `WHITE_LABEL_ARCHITECTURE.md`.

Date: 2026-07-18

Branch: `feature/async-persistence-contracts`

## Objective

The app separates customer, quote, and simple settings persistence from direct `localStorage` access and exposes async contracts to the UI services.

Current architecture:

```text
UI
-> Async services
-> Async repository contracts
-> Async LocalStorage adapter
-> LocalStorage repository
```

Future architecture:

```text
UI
-> Async services
-> Async repository contracts
-> SQLite repository
```

The isolated SQLite plugin bootstrap is implemented, but no SQLite repository is implemented and it is not connected to the provider.

```text
QA/CDP only -> sqliteBootstrap -> Tauri SQL plugin -> app-data/miami-trailer-quote.sqlite3
UI/services -> persistenceProvider -> Async LocalStorage adapter (unchanged)
```

Phase 3D.3 also exposes an inactive `sqliteRepositoryProvider` for migration/repository QA. It implements the async customer, quote, settings, metadata, and counter contracts, but customerService and quoteService are not connected to it. There is no import or dual-write.

The bootstrap uses `sqlite:miami-trailer-quote.sqlite3`, resolved by the plugin under app data. Future production design still uses integer cents, checked migrations, and one-time verified import with atomic cutover. These decisions do not change the active provider.

Quote records saved after `feature/quote-domain-model-v2` retain the current legacy fields and add `schemaVersion: 2` plus `domainModel`.

## Active Provider

Active provider:

```js
window.persistenceProvider.type === 'localStorage'
```

Provider file:

```text
www/services/persistence/persistence-provider.js
```

LocalStorage implementation:

```text
www/services/persistence/local-storage-repository.js
```

Async adapter:

```text
www/services/persistence/async-local-storage-adapter.js
```

The provider exposes:

- `store`
- `customers`
- `quotes`
- `settings`
- `keys`
- `errors`
- `isAsync`
- `capabilities`

## Repository Contracts

### Customer Repository

- `listCustomers()`
- `getCustomerById(id)`
- `createCustomer(customer)`
- `updateCustomer(id, changes)`
- `upsertCustomer(customer)`
- `deleteCustomer(id)`
- `restoreCustomer(id)`
- `searchCustomers(criteria)`

### Quote Repository

- `listQuotes()`
- `getQuoteById(id)`
- `createQuote(quote)`
- `updateQuote(id, changes)`
- `upsertQuote(quote)`
- `deleteQuote(id)`
- `duplicateQuote(id)`
- `searchQuotes(criteria)`
- `filterQuotes(criteria)`

### Settings Repository

- `getSetting(key)`
- `setSetting(key, value)`
- `getAllSettings()`
- `resetSettings()`

## API Shape Decision

The repository methods exposed by `persistenceProvider` are async in this phase.

Reason:

- Tauri SQLite APIs are async.
- UI persistence paths now use `await` for customer, quote, and settings operations.
- The LocalStorage implementation remains reusable through an async adapter.
- A later SQLite phase can replace the adapter without changing the public UI service contract again.

Future SQLite work should:

- Implement a SQLite repository behind the existing async contract.
- Keep LocalStorage as migration source and fallback until validated.
- Avoid adding parallel sync APIs.
- Use the provider states `localStorage`, `sqlite_initializing`, `sqlite_active`, `sqlite_failed_fallback`, and `migration_required`.
- Keep a single writer: no permanent dual-write and no silent fallback to stale LocalStorage after SQLite-only writes.

## Storage Inventory

| File | Function | Storage key | Data type | Read/write | Purpose | Must migrate later | Risk |
| --- | --- | --- | --- | --- | --- | --- | --- |
| `www/services/persistence/local-storage-repository.js` | store repository | `miami-trailer-quote-storage-v1` | JSON object | read/write | customers, quotes, counters | Yes | quota/corrupt JSON/profile deletion |
| `www/services/persistence/local-storage-repository.js` | settings repository | `miami-trailer-quote-theme-v2` | string | read/write | active theme | Optional | low |
| `www/services/persistence/local-storage-repository.js` | settings repository | `miami-trailer-quote-theme` | string | read/write | backward theme compatibility | Optional | low |
| `www/services/persistence/local-storage-repository.js` | settings repository | `miami-trailer-quote-color-palette-v1` | JSON object | read/write | visual palette preference | Optional | invalid JSON |
| `www/index.html` | early theme bootstrap | `miami-trailer-quote-theme-v2` | string | read | pre-paint theme | Optional | direct access is intentionally allowed to avoid theme flash |
| `scripts/tauri-cdp-smoke.js` | CDP smoke | temporary `codex-tauri-*` keys | string/JSON | read/write/delete | automated QA | No | test-only |
| `server/QuoteBuilderServer.ps1` | legacy server mode | `data/quotes.json` | JSON | read/write | optional PowerShell server quote storage | Convert/import later | not used by Tauri |
| `server/QuoteBuilderServer.ps1` | legacy server mode | `data/settings.json` | JSON | read/write | optional PowerShell server settings | Convert/import later | not used by Tauri |

No `sessionStorage` usage was found.

## Direct Storage Access Policy

Authorized direct storage files:

- `www/services/persistence/local-storage-repository.js`
- `www/index.html`, early theme bootstrap only
- `scripts/tauri-cdp-smoke.js`, automated QA only

Static test:

```text
tests/persistence-static.tests.js
```

## Compatibility Keys

Preserved keys:

- `miami-trailer-quote-storage-v1`
- `miami-trailer-quote-theme-v2`
- `miami-trailer-quote-color-palette-v1`

The repository also preserves the existing legacy theme key:

- `miami-trailer-quote-theme`

## Error Handling

Controlled error codes:

- `STORAGE_UNAVAILABLE`
- `QUOTA_EXCEEDED`
- `INVALID_JSON`
- `RECORD_NOT_FOUND`
- `DUPLICATE_ID`
- `INVALID_RECORD`
- `FAILED_SAVE`
- `FAILED_UPDATE`
- `FAILED_DELETE`

Invalid JSON behavior:

- The app does not crash.
- The raw invalid value is not overwritten during read.
- A controlled blank state is returned for the session.
- The issue is logged without dumping customer data.
- The repository keeps an in-memory backup reference for diagnostics.

## Quote Snapshots

Saved quotes already clone these fields:

- `trailerConfiguration`
- `businessConcept`
- `equipment`
- `additionalFeatures`
- `fees`
- `discounts`
- `taxes`
- `calculationBreakdown`
- `termsAndConditions`

Persisted quote records also include:

- customer snapshot
- status
- quote number
- final total
- down payment
- remaining balance
- notes
- dates

Fields that depend on the live catalog during creation/editing:

- SKU descriptions when selected from current catalog.
- Current catalog prices when building new line items.
- Derived recommendations and compatibility logic.

The saved quote record stores selected line data as a snapshot, but a future SQLite migration should preserve enough catalog metadata to prove historical pricing.
# Copia de transición SQLite

`sqliteLocalStorageImporter` es un servicio aislado de transición. Lee el provider localStorage sin mutarlo y escribe una copia verificada a SQLite bajo invocación explícita. `persistenceProvider` sigue construido por `createAsyncLocalStorageAdapter`; el importador no participa en lecturas/escrituras normales de la aplicación.
# Activation gate addendum

Startup now prepares SQLite through an isolated coordinator, while the service graph remains bound to the async localStorage provider. Recommendation and active provider are separate concepts; no dual-write exists.
# Active provider phase

The runtime path is now UI → async services → active persistence selector → one repository provider. SQLite is primary after a verified activation; localStorage is an explicit fallback and retained read-only legacy source. Business data is never dual-written or mixed across providers.
# Backup and recovery boundary

The active SQLite provider owns a backup service backed by narrow Tauri commands. All write transactions consult the coordinated backup lock. The browser receives metadata and IDs, not filesystem paths. localStorage remains retained read-only; there is no dual write and recovery never silently switches providers.
