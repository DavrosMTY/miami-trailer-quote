# White-label architecture

Phase 4E adds a profile-owned document layer. The persisted quote snapshot and frozen active profile feed a shared document model/renderer; the UI only supplies a quote ID. Local branding, versioned terms and print rules are resolved at build time, and rendering never consults the current catalog.

Phase 4D adds compile-time identities and per-profile outputs. See `WHITE_LABEL_BUILD_ISOLATION.md`, `PROFILE_STORAGE_LAYOUT.md`, and `PROFILE_BUILD_OUTPUTS.md`.

Commercial configuration 4C embeds versioned catalog, pricing and explicit rules into the frozen profile. Dedicated services expose data while the existing money and calculation engines remain shared.

The application uses Model A: one source tree, one validated profile selected before compilation, and one independent bundle per company. `profiles/_defaults` contains shared policy, `profiles/_schema` the formal contract, and each named directory the company's identity, component overrides and assets.

Branding 4B adds validated visual configuration and local build assets. The runtime UI consumes branding through `branding-service.js`; build preparation copies approved PNG/ICO assets into generated web and Tauri locations.

The deterministic flow is:

`defaults -> profile component overrides -> validation -> collision/security checks -> deeply frozen runtime configuration`

`scripts/profile-core.js` is the build-time authority. `www/services/config/profile-loader.js` accepts only the bundled profile and publishes read-only `window.appProfile`/`window.appConfig` before persistence and UI services load. User-provided paths and arbitrary fetches are not supported.

SQLite receives `databaseFilename` and `quotePrefix` from the resolved profile. `appDataSubdirectory` documents the profile's isolated storage namespace; the compile-time Tauri identifier remains the authority for the physical Windows AppData location. No schema or migration changes are made.

Feature flags are queryable through `profileLoader.isFeatureEnabled(name)`. In 4A they do not redesign or hide modules.
# Release pipeline boundary

The profile resolver remains the source of identity, branding, commercial data, documents and storage isolation. `scripts/release-profile.mjs` is an orchestration boundary above it: it creates no new profile model and changes neither SQLite nor catalog/pricing data. Generated Tauri/runtime overlays are snapshotted and restored; immutable release evidence is stored under `dist/releases`.
# Final audit boundary

Phase 4G treats `profiles/_template` as scaffolding, never as a selectable profile. Generic
runtime code must remain profile-neutral. `scripts/white-label-audit.mjs` is the repeatable
repository gate; physical runtime and installation evidence remains a release approval gate.
# Guided Quote Builder (Phase 5A.1)

The Guided Quote Builder belongs to the shared application core and is enabled/configured per profile. Miami provides catalog, pricing, rules and visible identity. Local Edition persists drafts through the active SQLite provider; Team Cloud is deferred. The existing Advanced Builder remains the supported fallback.
