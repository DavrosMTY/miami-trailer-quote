# Tauri Wrapper Report

Date: 2026-07-16

Branch: `feature/tauri-wrapper`

## Summary

A minimal Tauri 2 wrapper was added for the existing `www/` frontend.

No application UI redesign, quote-builder change, catalog change, price change, SQLite migration, updater, i18n migration, or remote backend was implemented.

## Package

- `package.json` created.
- Tauri CLI installed locally as a dev dependency.
- Tauri CLI version: `tauri-cli 2.11.4`.

Scripts:

```powershell
npm.cmd run app:dev
npm.cmd run app:build
npm.cmd run test:quote
npm.cmd run test:services
npm.cmd test
```

## Tauri Structure

- `src-tauri/Cargo.toml`
- `src-tauri/Cargo.lock`
- `src-tauri/build.rs`
- `src-tauri/src/main.rs`
- `src-tauri/src/lib.rs`
- `src-tauri/tauri.conf.json`
- `src-tauri/capabilities/default.json`
- `src-tauri/icons/icon.ico`
- `src-tauri/icons/icon.png`

Generated build outputs are under `src-tauri/target/` and are ignored by Git.

## Configuration

- Product name: `Miami Trailer Quote`
- Identifier: `com.miamitrailer.quote`
- Version: `0.1.0`
- Frontend directory: `../www`
- Main window title: `Miami Trailer Quote`
- Initial window size: `1280x860`
- Minimum window size: `1024x700`
- Resizable: true
- Centered: true
- Fullscreen by default: false
- Bundle target: NSIS

## Capabilities

Only the minimal default capability is enabled:

```json
{
  "permissions": ["core:default"]
}
```

Not enabled:

- Shell command execution.
- Broad filesystem access.
- SQL.
- Store plugin.
- Dialog plugin.
- Updater.
- Native HTTP plugin.
- Native opener plugin.

## Frontend Validation

The wrapper packages `www/` directly. The existing relative scripts remain unchanged:

- `data/company-config.js`
- `data/demo-config.js`
- `data/demo-data.js`
- `data/provisional-catalog.js`
- `services/catalog-service.js`
- `services/quote-calculation-engine.js`
- `services/customer-quote-service.js`
- `data/catalog-data.js`
- `data/phase2-notes-data.js`
- `data/app-version.js`

No absolute local paths were introduced.

## External Dependencies Still Present

- Google Fonts CDN.
- Google Maps links.
- Lucidchart link.
- Epicor link.
- ClickLease link.
- HubSpot link.
- Nominatim/OpenStreetMap fetch.

These were not changed in this phase. External-link behavior should be reviewed later; some links may open inside the WebView until a deliberate browser-open strategy is added.

## Persistence

Existing `localStorage` behavior was preserved.

Automated service tests passed. Full Tauri-window localStorage verification, including creating a quote through the UI, closing, reopening, and checking persistence, still needs interactive QA because this phase did not add automation hooks or change the app to expose test APIs.

## Print And Export

Existing code remains unchanged:

- `window.print()`.
- JSON config export through Blob download.
- SVG floor-plan export through Blob download.
- PNG floor-plan export through canvas/object URL download.

These need interactive desktop QA in a follow-up pass. They were not rewritten.

## Test Results

Command:

```powershell
npm.cmd test
```

Result:

- Quote calculation tests: 15 passed.
- Customer/quote service tests: 8 passed.
- Total: 23 passed.

## Development Run

Command:

```powershell
npm.cmd run app:dev
```

Result:

- The command built a debug executable.
- A `miami-trailer-quote.exe` process was started from `src-tauri/target/debug/`.
- The command timed out in the automation harness because Tauri dev stays alive while the desktop app runs.
- The process was stopped after validation.

Debug executable:

`C:\Development\MiamiTrailerQuote\src-tauri\target\debug\miami-trailer-quote.exe`

## Build Result

Command:

```powershell
npm.cmd run app:build
```

Result:

- Release build succeeded.
- One linker stdout warning was emitted while creating the DLL import library; build completed.
- First successful build duration after dependencies were downloaded: approximately 56 seconds.

Executable:

`C:\Development\MiamiTrailerQuote\src-tauri\target\release\miami-trailer-quote.exe`

Executable size:

`8,937,984 bytes`

Installer:

`C:\Development\MiamiTrailerQuote\src-tauri\target\release\bundle\nsis\Miami Trailer Quote_0.1.0_x64-setup.exe`

Installer size:

`1,980,378 bytes`

## Installer Validation

The NSIS installer was tested silently with an explicit test directory:

`C:\Development\MiamiTrailerQuoteInstallTest`

Validation result:

- Installer created `miami-trailer-quote.exe`.
- Installer created `uninstall.exe`.
- Installed executable started as process `miami-trailer-quote`.
- Process was closed.
- Silent uninstaller ran.
- Test install directory was removed.

Interactive items not completed by automation:

- Create a quote through the Tauri UI.
- Close and reopen to confirm quote persistence through the UI.
- Toggle light/dark mode through the UI.
- Confirm print/export UX through native WebView dialogs.

## Pending Risks

- Google Fonts dependency was removed in `feature/tauri-compatibility`.
- External links now use a scoped Tauri opener allowlist in `feature/tauri-compatibility`.
- `localStorage` remains temporary production persistence.
- Print/download behavior needs interactive QA.
- Installer is unsigned.
- Updater is not configured.
- No SQLite or durable local database yet.

## Compatibility Follow-Up

See:

- `docs/TAURI_COMPATIBILITY_REPORT.md`
- `docs/DESKTOP_QA_CHECKLIST.md`
- `docs/EXTERNAL_DEPENDENCIES.md`
- `docs/OFFLINE_BEHAVIOR.md`
# Tauri Wrapper Report

## Current Status

The minimal Tauri wrapper now loads the main frontend through Tauri's internal app protocol in both development and release.

Final observed URL:

```text
http://tauri.localhost/
```

This is the Windows/WebView2 representation of Tauri's internal app origin for `WebviewUrl::App("index.html")`.

## Window Model

- Window count: 1
- Label: `main`
- Title: `Miami Trailer Quote`
- Frontend: `www/index.html`
- `frontendDist`: `../www`
- Automatic configured window creation: disabled with `"create": false`
- Manual Rust window creation: enabled with `WebviewUrl::App("index.html")`

## Important Fix

The original wrapper configuration did not enable Tauri's `custom-protocol` feature. In `tauri dev`, this caused the main WebView to remain at `about:blank`.

The rejected interim workaround loaded `file:///C:/Development/MiamiTrailerQuote/www/index.html`, which gave the page a `null` origin and caused CORS failures for local JSON.

The approved fix is:

```toml
tauri = { version = "2", features = ["custom-protocol"] }
```

and a single window created with:

```rust
tauri::WebviewUrl::App("index.html".into())
```

## Validation

Commands run:

```powershell
npm.cmd exec tauri info
npm.cmd run app:dev
npm.cmd test
npm.cmd run app:build
```

Results:

- `tauri info`: parsed config successfully.
- `app:dev`: loaded `http://tauri.localhost/`.
- Existing tests: 23 passed.
- Tauri frontend smoke test: passed.
- Build: passed.
- NSIS installer: generated successfully.

Generated installer:

```text
C:\Development\MiamiTrailerQuote\src-tauri\target\release\bundle\nsis\Miami Trailer Quote_0.1.0_x64-setup.exe
```

## JSON And Network

Validated JSON fetches from the Tauri internal origin:

- `data/phase2-branches.json`
- `data/phase2-rules.json`

Both returned:

- `200`
- `application/json`
- valid JSON

Observed after reload:

- no `CorsDisabledScheme`
- no `origin null`
- no `net::ERR_FAILED`
- no local JSON `404`
- no local JSON `Failed to fetch`

## Remaining Manual QA

See `docs/TAURI_MANUAL_QA.md`.
