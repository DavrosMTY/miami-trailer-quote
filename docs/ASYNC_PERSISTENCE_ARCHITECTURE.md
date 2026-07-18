# Async Persistence Architecture

Date: 2026-07-17

Branch: `feature/async-persistence-contracts`

## Objective

The desktop app now uses async persistence contracts from the UI service boundary down to the repository adapter.

Current architecture:

```text
UI
-> Async services
-> Async repository contracts
-> Async LocalStorage adapter
-> LocalStorage repository
```

SQLite is not implemented in this phase.

## Runtime Chain

- `www/index.html` calls `customerService` and `quoteService` with `await` on persistence-sensitive operations.
- `www/services/customer-quote-service.js` exposes async customer and quote methods for reads and writes.
- `www/services/persistence/persistence-provider.js` exposes the active provider as an async contract.
- `www/services/persistence/async-local-storage-adapter.js` wraps the existing LocalStorage repository in Promise-returning methods.
- `www/services/persistence/local-storage-repository.js` remains the concrete storage implementation.

## Provider Metadata

The active provider remains LocalStorage-backed:

```js
window.persistenceProvider.type === 'localStorage'
window.persistenceProvider.isAsync === true
```

The adapter also exposes:

- `providerType: 'async-localStorage-adapter'`
- `schemaVersion: 1`
- `capabilities.transactions === false`
- `capabilities.persistent === true`
- `capabilities.offline === true`

## Async Boundary

Public persistence-sensitive service methods return Promises:

- `customerService.list`
- `customerService.getById`
- `customerService.save`
- `quoteService.generateQuoteNumber`
- `quoteService.list`
- `quoteService.getById`
- `quoteService.save`
- `quoteService.update`
- `quoteService.duplicate`
- `quoteService.delete`
- `quoteService.changeStatus`

Validation-only helpers may remain synchronous when they do not read or write persisted state.

## Write Ordering

`customer-quote-service.js` serializes write operations through an internal queue. This prevents overlapping saves from reading the same old store and overwriting each other when the adapter is later replaced by SQLite.

## Storage Keys

The async phase preserves existing keys:

- `miami-trailer-quote-storage-v1`
- `miami-trailer-quote-theme-v2`
- `miami-trailer-quote-theme`
- `miami-trailer-quote-color-palette-v1`

No user data migration is required for this phase.

## Verified

- Unit and static tests pass through `npm.cmd test`.
- Tauri dev smoke passes with async service calls.
- Tauri release smoke passes with async service calls.
- Tauri build produces the release executable and NSIS installer.
