# Tauri Environment Audit

Date: 2026-07-16

Working directory: `C:\Development\MiamiTrailerQuote`

Original OneDrive copy status: historical backup only; not used for this audit.

## System

- OS: Microsoft Windows 10.0.19045, `cmd /c ver` reported `10.0.19045.6456`.
- OS architecture: X64.
- Process architecture: X64.
- Processor architecture environment: AMD64.

## Repository

- Current branch: `main`.
- Baseline commit at audit start: `2356ae7 chore: establish clean project baseline`.
- Working tree before this audit document: clean except ignored `data/`.
- Ignored local data: `data/`.
- Remote: `origin https://github.com/TU_USUARIO/miami-trailer-quote.git`.
- Remote status: needs configuration because it appears to be a placeholder URL.

## Detected Versions

| Requirement | Detected version | Required status | Current status | Action needed | Blocking | Notes |
|---|---:|---|---|---|---|---|
| Git | Working; latest commit `2356ae7` | Required | Ready | Correct placeholder remote before push | No | Repo is outside OneDrive at `C:\Development\MiamiTrailerQuote`. |
| GitHub remote | `origin https://github.com/TU_USUARIO/miami-trailer-quote.git` | Required for push only | Needs configuration | Replace with real private GitHub repo URL | No for local audit | Do not push to placeholder. |
| Node.js | `v24.18.0`, x64, `C:\Program Files\nodejs\node.exe` | Required if using npm CLI strategy | Ready | None now | No | Tauri docs recommend LTS; keep current unless package compatibility fails. |
| npm | `11.16.0`, `C:\Program Files\nodejs\npm.cmd` | Required if using npm CLI strategy | Ready with caveat | Create/check `%APPDATA%\npm` before installing npm CLIs | No | `npm list -g` failed because `C:\Users\josea\AppData\Roaming\npm` does not exist. |
| Rust | Not found | Required | Missing | Install rustup/Rust after Build Tools are installed | Yes | `rustc` is not on PATH. |
| Cargo | Not found | Required | Missing | Installed through rustup | Yes | `cargo` is not on PATH. |
| Rustup | Not found | Required | Missing | Install `Rustlang.Rustup` or official rustup installer | Yes | `rustup` is not on PATH. |
| MSVC Rust target | Not installed | Required | Missing | Use stable MSVC target `x86_64-pc-windows-msvc` | Yes | Do not install GNU target. |
| Visual Studio Build Tools | Not detected | Required on Windows | Missing | Install Visual Studio Build Tools | Yes | `vswhere.exe` was not found. |
| Desktop development with C++ | Not detected | Required on Windows | Missing | Select workload in Visual Studio Installer | Yes | Required by Tauri Windows development. |
| MSVC compiler | `cl.exe` not found | Required | Missing | Install with C++ Build Tools | Yes | `Get-Command cl.exe` failed. |
| Windows SDK | Not detected | Required | Missing | Install with C++ Build Tools workload | Yes | No Windows Kits registry/path detected. |
| Windows Resource Compiler | `rc.exe` not found | Required for Windows builds | Missing | Install Windows SDK | Yes | Needed by native Windows builds. |
| CMake | Not found | Optional unless a crate requires it | Optional/Missing | Install only if a future dependency requires it | No | Do not install now. |
| WebView2 Runtime | `150.0.4078.65` | Required | Ready | None | No | Detected via registry and `msedgewebview2.exe`. |
| Tauri CLI | Not detected | Needed later | Missing | Add as project dev dependency later | No until wrapper phase | Do not install globally or through Cargo now. |

## Official Requirement Notes

Tauri 2 documentation states that Windows development requires Microsoft C++ Build Tools and Microsoft Edge WebView2. It also recommends installing the "Desktop development with C++" workload and using Rust with the MSVC host triple such as `x86_64-pc-windows-msvc`.

Node.js is only needed when using JavaScript frontend tooling. Since this project will likely use the npm-based Tauri CLI strategy, Node/npm remain relevant.

## Frontend Architecture Review

- Frontend folder: `www/`.
- Entry point: `www/index.html`.
- Framework: none; HTML/CSS/JavaScript.
- CSS: mostly embedded in `index.html`.
- JavaScript: embedded in `index.html` plus service files under `www/services/`.
- Data: packaged under `www/data/`.
- Relative routes: scripts use relative paths such as `data/company-config.js` and `services/catalog-service.js`.
- CDN: Google Fonts is loaded from `https://fonts.googleapis.com`.
- Dynamic script loading: `document.write` loads `data/catalog-data.js` and `data/phase2-notes-data.js`.
- Local persistence: `localStorage`.
- Print/PDF: `window.print()`.
- Export: Blob/object URL downloads for config, SVG, and PNG.
- External links: Lucidchart, Epicor, ClickLease, HubSpot, Google Maps.
- External fetch: Nominatim/OpenStreetMap geocoding.
- Local server mode: optional PowerShell `HttpListener` on `http://localhost:8090`.

Potential Tauri/WebView2 issues to handle later:

- Bundle Google Fonts locally for offline use.
- Configure Tauri permissions/capabilities for external links and opener behavior.
- Decide whether geocoding uses browser fetch or Tauri HTTP plugin.
- Confirm `window.print()` behavior inside WebView2.
- Keep relative asset paths stable when served by Tauri.
- Replace file-mode persistence with app data storage in a later phase.
- Avoid relying on the legacy PowerShell local server for desktop runtime.

## Current Script Review

### `START_APP_V1.cmd`

Keep temporarily. It remains useful for legacy file/server mode while Tauri is not created.

### `INSTALAR_APP_V1.cmd`

Treat as legacy. It copies files to Documents and creates a desktop shortcut, but it is not a production installer.

### `server/QuoteBuilderServer.ps1`

Keep temporarily as a legacy local server and reference for existing JSON persistence endpoints. It should not be the final desktop runtime.

### `tests/*.js`

Keep and integrate later into `package.json` scripts. Current useful commands:

```powershell
node tests\quote-calculation-engine.tests.js
node tests\customer-quote-service.tests.js
```

Future `package.json` scripts should include equivalents such as:

```json
{
  "scripts": {
    "test:quote": "node tests/quote-calculation-engine.tests.js",
    "test:services": "node tests/customer-quote-service.tests.js",
    "test": "npm run test:quote && npm run test:services"
  }
}
```

Do not create `package.json` in this audit phase.

## Recommended CLI Strategy

Use Tauri CLI as a project-local npm development dependency later, not a Cargo-global CLI.

Reason:

- The project is frontend-first and will need npm scripts.
- A local dev dependency keeps CLI version pinned per repository.
- It avoids global duplicate Tauri CLI installations.
- It fits future commands like `npm run tauri dev` and `npm run tauri build`.

Cargo-based Tauri CLI is not recommended unless npm tooling becomes unsuitable.

## Node Recommendation

Detected Node.js 24 works for command execution. Do not change it automatically.

For long-term product stability, Node LTS is safer because package ecosystems usually test LTS first. If Node 24 causes dependency warnings later, install Node LTS side-by-side through a version manager such as nvm-windows or Volta instead of overwriting the system Node installation.

## Installations Performed

None.

No dependency, wrapper, Rust toolchain, package manager change, Tauri CLI, SQLite, updater, or GitHub workflow was installed or created.

## Manual Steps Pending

1. Install Visual Studio Build Tools from Microsoft.
2. In Visual Studio Installer, select `Desktop development with C++`.
3. Ensure these components are selected:
   - MSVC compiler/toolset.
   - Windows 10 or Windows 11 SDK.
   - Windows Resource Compiler through the SDK.
   - CMake only if needed later by native dependencies.
4. Install Rust using official rustup after Build Tools are installed:
   - Recommended command from official docs: `winget install --id Rustlang.Rustup`
   - Select/default to MSVC host triple: `x86_64-pc-windows-msvc`.
5. Restart terminal after installation.
6. Verify:

```powershell
rustc --version
cargo --version
rustup --version
rustup show
rustup target list --installed
```

7. Fix GitHub remote before pushing:

```powershell
git remote set-url origin https://github.com/YOUR_USER_OR_ORG/miami-trailer-quote.git
git remote -v
```

## Risks

- Environment is not ready to build Tauri until Rust MSVC and Microsoft C++ Build Tools/Windows SDK are installed.
- Current GitHub remote is a placeholder.
- npm global prefix folder is missing; global npm commands may fail until `%APPDATA%\npm` exists.
- Node 24 is newer than LTS; keep unless package compatibility issues appear.
- WebView2 is present and should not be reinstalled.

## Verification Commands

```powershell
Get-Location
git status
git branch --show-current
git log -1 --oneline
git remote -v
node --version
npm.cmd --version
where.exe node
where.exe npm
rustc --version
cargo --version
rustup --version
rustup show
rustup target list --installed
where.exe rustc
where.exe cargo
```

## Final State

Not ready for Tauri build yet.

Blocking missing requirements:

- Rust/rustup/cargo.
- Stable MSVC Rust toolchain.
- Microsoft C++ Build Tools.
- Desktop development with C++ workload.
- Windows SDK.
- Windows Resource Compiler.

Ready requirements:

- Git repository outside OneDrive.
- Node.js.
- npm basic commands.
- WebView2 Runtime.
