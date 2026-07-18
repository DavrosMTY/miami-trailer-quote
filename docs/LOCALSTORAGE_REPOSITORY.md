# LocalStorage Repository

Date: 2026-07-17

## Files

- `www/services/persistence/local-storage-repository.js`
- `www/services/persistence/async-local-storage-adapter.js`
- `www/services/persistence/persistence-provider.js`

## Active Implementation

The current provider is:

```js
window.persistenceProvider.type === 'localStorage'
```

This implementation keeps the existing persisted structure under:

```text
miami-trailer-quote-storage-v1
```

No data migration is required for existing browser/Tauri profiles.

The provider exposes LocalStorage through async contracts:

```js
window.persistenceProvider.isAsync === true
window.persistenceProvider.providerType === 'async-localStorage-adapter'
```

The concrete repository remains synchronous internally, but callers should not depend on that detail.

## Store Shape

```js
{
  version: 1,
  customers: [],
  quotes: [],
  counters: {
    quoteYear: null,
    quoteSequence: 0
  }
}
```

## Corrupt Data Strategy

If JSON parsing fails:

- Return a controlled blank store.
- Do not overwrite the original value.
- Store the raw invalid value in memory for diagnostics.
- Log only the key name, not the stored customer data.

The next successful save writes a valid store back to the same preserved key.

## Settings

Theme:

- Reads `miami-trailer-quote-theme-v2`.
- Falls back to `miami-trailer-quote-theme`.
- Writes both keys for backward compatibility.

Palette:

- Reads/writes `miami-trailer-quote-color-palette-v1`.

Theme and palette may remain simple preferences outside SQLite if production requirements allow it. Customer and quote data should move to durable storage later.

## Legacy JSON / PowerShell Server

These files remain legacy/alternate mode artifacts:

- `server/QuoteBuilderServer.ps1`
- `data/quotes.json`
- `data/settings.json`

The Tauri app does not depend on them.

Future options:

- Remove server mode after desktop persistence is mature.
- Convert JSON files into one-time import tools.
- Keep them only as development utilities with clear warnings.

## Async Adapter

`async-local-storage-adapter.js` wraps these repository groups:

- `store`
- `customers`
- `quotes`
- `settings`

Each public method returns a Promise. This keeps the current LocalStorage data intact while preparing the app for a future SQLite repository.
