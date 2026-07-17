# Tauri Compatibility Report

Date: 2026-07-17

Branch: `feature/tauri-compatibility`

## Summary

The existing `www/` frontend now runs in the Tauri 2 desktop wrapper without a localhost server and with a narrower desktop runtime policy.

This phase did not introduce SQLite, updater, i18n migration, quote redesign, catalog/pricing changes, GitHub Actions, code signing, or new business rules.

## Implemented

- Removed runtime Google Fonts loading from `www/index.html`.
- Switched the current font stack to system fonts.
- Added Tauri opener plugin.
- Added an approved external URL helper in the frontend.
- Routed approved external links through `window.__TAURI__.opener.openUrl`.
- Limited opener permissions to explicit known domains.
- Added a CSP to `src-tauri/tauri.conf.json`.
- Kept one main Tauri window loading `index.html` from packaged `www/`.
- Added timeout and controlled failure handling for Nominatim geocoding.
- Bound the theme toggle through JavaScript instead of relying on an inline `onclick`.
- Added `scripts/tauri-cdp-smoke.js` for repeatable WebView/CDP validation.
- Expanded Tauri smoke tests from 3 checks to 6 checks.

## Tauri Configuration

- `build.frontendDist`: `../www`
- Window count: 1
- Main URL in WebView2: `http://tauri.localhost/`
- `withGlobalTauri`: `true`
- CSP: enabled
- Broad filesystem/shell/process permissions: not enabled

Allowed opener scopes:

- `https://www.google.com/maps/**`
- `https://lucid.app/**`
- `https://centralusdtapp45.epicorsaas.com/**`
- `https://partner.clicklease.com/**`
- `https://app.hubspot.com/**`

## Validation Results

Automated test command:

```powershell
npm.cmd test
```

Result:

- Quote calculation tests: 15 passed.
- Customer/quote service tests: 8 passed.
- Tauri frontend smoke checks: 6 passed.

Build command:

```powershell
npm.cmd run app:build
```

Result:

- Release executable generated.
- NSIS installer generated.
- Build warning: linker stdout while creating the import library; non-blocking.

Generated installer:

```text
C:\Development\MiamiTrailerQuote\src-tauri\target\release\bundle\nsis\Miami Trailer Quote_0.1.0_x64-setup.exe
```

CDP smoke results:

- Release executable: passed.
- `app:dev`: passed.
- Installed executable from NSIS: passed.

Observed runtime:

- URL: `http://tauri.localhost/`
- Document ready state: `complete`
- Console errors: none
- Failed resources: none
- Theme switch: passed
- Navigation click: passed
- `localStorage`: passed
- Offline simulation: passed

Loaded scripts observed:

- `data/company-config.js`
- `data/demo-config.js`
- `data/demo-data.js`
- `data/provisional-catalog.js`
- `services/catalog-service.js`
- `services/quote-calculation-engine.js`
- `services/customer-quote-service.js`
- `data/catalog-data.js`
- `data/app-version.js`

## Remaining Risks

- `localStorage` remains temporary persistence and is not production-grade customer storage.
- CSP still needs `'unsafe-inline'` until the single-file HTML is decomposed or inline handlers are removed.
- Print/export behavior still needs manual desktop QA.
- External opener behavior still needs human confirmation in the installed app.
- Installer is unsigned.
- Updater is not configured.
