# Offline Behavior

Date: 2026-07-17

## Current Support

The desktop app can load its primary UI from the Tauri packaged frontend without a localhost server or internet connection.

Validated through WebView/CDP:

- Main document loads from `http://tauri.localhost/`.
- Bundled scripts load from `www/data` and `www/services`.
- Local JSON files load from the packaged app origin.
- Navigation remains usable.
- Light/dark theme switch responds.
- `localStorage` read/write works.
- Existing customer and quote services are available.

## Online-Only Features

The branch finder geographic suggestion service uses Nominatim and requires network access.

When offline or timed out:

- The app does not block startup.
- The user can keep typing the address manually.
- The app surfaces a controlled message instead of crashing.

External business shortcuts and Google Maps links require network access and open outside the WebView through the Tauri opener plugin.

## Persistence

Current persistence is still browser-profile `localStorage`.

This is acceptable for the compatibility phase only. Production desktop persistence should move to a durable app data store in a later phase, without changing the public contracts of:

- `customerService`
- `quoteService`

## Not Implemented In This Phase

- SQLite.
- Tauri store plugin.
- File-backed persistence.
- Offline map database.
- Sync/backup.
- Updater.
