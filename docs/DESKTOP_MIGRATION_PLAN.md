# Desktop Migration Plan

## Current Phase

This phase adds a minimal Tauri 2 desktop wrapper around the existing `www/` frontend.

The application remains HTML, CSS, and JavaScript. No React, Vue, Vite, Webpack, SQLite, updater, i18n migration, catalog change, pricing change, or UI redesign was introduced.

## Implemented

- `package.json` with npm scripts for tests and Tauri commands.
- Local Tauri CLI development dependency.
- `src-tauri/` with minimal Rust entrypoint.
- Tauri configuration for Windows NSIS packaging.
- Minimal `core:default` capability only.
- Windows icon required by the Tauri bundler.
- Local build artifact and NSIS installer generation.

## Scripts

```powershell
npm.cmd run app:dev
npm.cmd run app:build
npm.cmd run test:quote
npm.cmd run test:services
npm.cmd test
```

## Current Architecture

- Frontend directory: `www/`.
- Entry point: `www/index.html`.
- Data files: `www/data/`.
- Services: `www/services/`.
- Desktop wrapper: `src-tauri/`.
- Temporary persistence: browser `localStorage`.

## Later Phases

1. Replace CDN fonts with bundled local fonts.
2. Decide external-link behavior and add opener handling if needed.
3. Test and adapt `window.print()` and Blob downloads for desktop UX.
4. Migrate persistence from `localStorage` to a durable app data store.
5. Add updater after releases and signing strategy are defined.
6. Add code signing.
7. Add stable/prerelease release process.

## Not Yet Implemented

- SQLite.
- Updater.
- GitHub Actions.
- Code signing.
- Native file dialogs.
- Native filesystem permissions.
- Store plugin.
- Shell plugin.
- Remote backend.
