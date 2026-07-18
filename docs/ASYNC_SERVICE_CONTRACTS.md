# Async Service Contracts

Date: 2026-07-17

## Rule

Any method that reads or writes customers, quotes, quote counters, or settings through the persistence provider must be treated as async by callers.

The UI must use `await` or Promise handling for those methods.

## Customer Service

Async methods:

- `customerService.list(options)`
- `customerService.getById(id)`
- `customerService.save(customer)`

Expected result shape for saves:

```js
{
  ok: true,
  customer
}
```

Validation failures keep the existing controlled result shape:

```js
{
  ok: false,
  errors
}
```

## Quote Service

Async methods:

- `quoteService.generateQuoteNumber()`
- `quoteService.list(filters)`
- `quoteService.getById(id)`
- `quoteService.save(input, options)`
- `quoteService.update(id, changes)`
- `quoteService.duplicate(id)`
- `quoteService.delete(id)`
- `quoteService.changeStatus(id, status)`

New saved quotes continue to include:

- legacy-compatible fields used by the current UI
- `schemaVersion: 2`
- `domainModel.schemaVersion: 2`

## Settings

Settings access through the provider is async:

- `persistenceProvider.settings.getSetting(key)`
- `persistenceProvider.settings.setSetting(key, value)`
- `persistenceProvider.settings.getAllSettings()`
- `persistenceProvider.settings.resetSettings()`

The early theme bootstrap in `www/index.html` may still read `localStorage` directly before the full app initializes to avoid a visible theme flash.

## UI Expectations

UI actions that save, duplicate, delete, update status, render persisted lists, or load persisted detail records must handle async results.

Critical actions should prevent duplicate writes while a save is already in flight.

## Smoke Expectations

CDP smoke tests must evaluate service calls with `awaitPromise: true` and use async IIFEs when calling async services inside the WebView.
