# Desktop Migration Plan

> SQLite design update (2026-07-18): persistence implementation is split into phases 3D.2-3D.6 in `SQLITE_IMPLEMENTATION_ROADMAP.md`. The database is designed for the per-user Tauri app-data directory; no SQLite runtime work is included in the design phase.

## Current Phase

This phase adds a minimal Tauri 2 desktop wrapper around the existing `www/` frontend.

The application remains HTML, CSS, and JavaScript. No React, Vue, Vite, Webpack, SQLite, updater, i18n migration, catalog change, pricing change, or UI redesign was introduced.

## Implemented

- `package.json` with npm scripts for tests and Tauri commands.
- Local Tauri CLI development dependency.
- `src-tauri/` with minimal Rust entrypoint.
- Tauri configuration for Windows NSIS packaging.
- Minimal `core:default` capability plus scoped opener permission for approved external URLs.
- Windows icon required by the Tauri bundler.
- Local build artifact and NSIS installer generation.
- Runtime Google Fonts dependency removed.
- Nominatim geocoding made non-blocking with timeout handling.
- WebView/CDP smoke validation script added.
- Persistence abstraction introduced with LocalStorage as the active provider.
- Quote Domain Model v2 introduced as a compatibility snapshot on newly saved quotes.
- Async persistence contracts introduced from UI services to repository provider.
- Async LocalStorage adapter added as SQLite preparation.

## Scripts

```powershell
npm.cmd run app:dev
npm.cmd run app:build
npm.cmd run test:quote
npm.cmd run test:services
npm.cmd run app:smoke:dev
npm.cmd run app:smoke:release
npm.cmd test
```

## Current Architecture

- Frontend directory: `www/`.
- Entry point: `www/index.html`.
- Data files: `www/data/`.
- Services: `www/services/`.
- Desktop wrapper: `src-tauri/`.
- Current persistence: async provider backed by browser `localStorage`.

## Later Phases

1. Test and adapt `window.print()` and Blob downloads for desktop UX.
2. Implement SQLite repository behind the async persistence provider.
3. Migrate persisted quote snapshots to SQLite using Quote v2.
4. Add updater after releases and signing strategy are defined.
5. Add code signing.
6. Add stable/prerelease release process.
7. Reduce CSP inline allowances during a dedicated frontend cleanup.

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
- SQLite repository.
