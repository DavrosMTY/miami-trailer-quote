# Async Repository Migration Plan

## Current State

The active UI persistence paths, services, and provider contracts are now async.

SQLite is not implemented in this phase.

Current path:

```text
UI -> Async services -> Async repository contracts -> Async LocalStorage adapter -> LocalStorage repository
```

## Completed

- Added `www/services/persistence/async-local-storage-adapter.js`.
- Updated `persistence-provider.js` to expose the async adapter.
- Updated customer and quote service persistence methods to return Promises.
- Updated UI persistence call sites to use async service calls.
- Updated repository and service tests for async contracts.
- Updated CDP smoke persistence calls to await async services.

## Remaining Migration Work

1. Add a SQLite repository implementing the same async contract.
2. Add migration from `miami-trailer-quote-storage-v1`.
3. Add repository parity tests between LocalStorage adapter and SQLite.
4. Add backup and rollback steps before production migration.
5. Remove LocalStorage write usage only after SQLite migration is stable.

## Contract Rule

Do not add new synchronous customer, quote, counter, or settings persistence calls. New persistence work should target the async provider contract.

## Recommendation

Proceed to SQLite only after this branch is committed and smoke/build validation remains green.
