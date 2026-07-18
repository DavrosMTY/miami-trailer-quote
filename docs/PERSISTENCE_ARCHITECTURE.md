# Persistence Architecture

Date: 2026-07-17

Branch: `feature/persistence-abstraction`

## Objective

The app now separates customer, quote, and simple settings persistence from direct `localStorage` access.

Current architecture:

```text
UI
-> Services
-> Repository contracts
-> LocalStorage repository
```

Future architecture:

```text
UI
-> Services
-> Repository contracts
-> SQLite repository
```

SQLite is not implemented in this phase.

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

The provider exposes:

- `store`
- `customers`
- `quotes`
- `settings`
- `keys`
- `errors`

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

The repository methods are synchronous in this phase.

Reason:

- The existing UI and services call `customerService` and `quoteService` synchronously in many places.
- Changing the service API to Promises now would create broad UI risk unrelated to persistence abstraction.
- The repository boundary is now explicit, so a later SQLite phase can introduce an async adapter deliberately.

Future SQLite work should either:

- Convert services to async in a dedicated phase, or
- Add a compatibility adapter while the UI is migrated route by route.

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
