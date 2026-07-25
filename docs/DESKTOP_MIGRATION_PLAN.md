# Desktop Migration Plan

> White-label 4A adds pre-build profile validation and a generated Tauri configuration overlay. `productName`, `identifier` and window title are selected before compilation; the identifier is not mutable at runtime. Final multi-company installers remain a later phase.

> SQLite update (2026-07-18): phase 3D.2 now installs and validates the SQL plugin bootstrap. Phases 3D.3-3D.6 remain pending. The active provider is still LocalStorage.
>
> Phase 3D.3 update: versioned schema, isolated repositories, transaction batching, money conversion, and QA smokes are implemented. Phases 3D.4-3D.6 remain pending; LocalStorage is still the active provider.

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
- Official SQL plugin 2.4.0 registered with SQLite support and least-privilege SQL capability on `main`.
- Isolated `sqlite:miami-trailer-quote.sqlite3` technical CRUD/close bootstrap validated in dev, release, and installed NSIS builds.

## Scripts

```powershell
npm.cmd run app:dev
npm.cmd run app:build
npm.cmd run test:quote
npm.cmd run test:services
npm.cmd run app:smoke:dev
npm.cmd run app:smoke:release
npm.cmd run app:smoke:sqlite:dev
npm.cmd run app:smoke:sqlite:release
npm.cmd run app:smoke:sqlite-repositories:dev
npm.cmd run app:smoke:sqlite-repositories:release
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

- Production SQLite repositories, schema, migrations, import, and provider activation.
- Updater.
- GitHub Actions.
- Code signing.
- Native file dialogs.
- Native filesystem permissions.
- Store plugin.
- Shell plugin.
- Remote backend.
- SQLite repository.
# Fase SQLite 3D.4

Disponible importación automática idempotente y transaccional hacia SQLite con base QA separada. Esta fase no autoriza activar SQLite, borrar localStorage, añadir fallback ni dual-write.
# SQLite activation gate

Desktop startup performs a non-blocking SQLite readiness preparation after early theme bootstrap. The application continues with localStorage for this phase; permanent activation is a later, explicit migration step.
# SQLite provider active

Desktop startup now gates service access on the active provider selector. Production migrations remain idempotent and QA cleanup is record-scoped; the production database is never removed as part of QA.
# Pre-operation protection

Existing databases receive `pre_migration` before a pending schema migration and `pre_import` before localStorage import. Fresh installs with no applied schema do not create meaningless empty backups. Future destructive migrations must use the same service and abort if backup creation fails.
# Persistence recovery gate

El arranque desktop debe resolver la inspección pre-open antes de permitir migraciones o escrituras. La desaparición posterior de SQLite nunca autoriza fallback escribible silencioso a localStorage.
