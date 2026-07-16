# Tauri Environment Audit

Date: 2026-07-16

Last validation update: 2026-07-16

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
- Latest committed audit baseline before this update: `eb6fd7c docs: audit tauri environment readiness`.
- Working tree before this validation update: clean.
- Ignored local data: `data/`.
- Remote: `origin https://github.com/DavrosMTY/miami-trailer-quote.git`.
- Remote status: ready and matches the requested repository URL.

## Detected Versions

| Requirement | Detected version | Required status | Current status | Action needed | Blocking | Notes |
|---|---:|---|---|---|---|---|
| Git | Working; branch `main`; latest pre-update commit `eb6fd7c` | Required | Ready | None | No | Repo is outside OneDrive at `C:\Development\MiamiTrailerQuote`. |
| GitHub remote | `origin https://github.com/DavrosMTY/miami-trailer-quote.git` | Required for push | Ready | None | No | Remote matches the requested URL. |
| Node.js | `v24.18.0`, x64, `C:\Program Files\nodejs\node.exe` | Required if using npm CLI strategy | Ready | None now | No | Tauri docs recommend LTS; keep current unless package compatibility fails. |
| npm | `11.16.0`, `C:\Program Files\nodejs\npm.cmd` | Required if using npm CLI strategy | Ready | None now | No | Use `npm.cmd` in PowerShell. |
| Rust | `rustc 1.97.1 (8bab26f4f 2026-07-14)` at `C:\Users\josea\.cargo\bin\rustc.exe` | Required | Needs configuration | Add `C:\Users\josea\.cargo\bin` to PATH or open a terminal where rustup updated PATH | Yes in current shell | Installed, but `rustc` is not available by name in this session. |
| Cargo | `cargo 1.97.1 (c980f4866 2026-06-30)` at `C:\Users\josea\.cargo\bin\cargo.exe` | Required | Needs configuration | Add `C:\Users\josea\.cargo\bin` to PATH or open a terminal where rustup updated PATH | Yes in current shell | Installed, but `cargo` is not available by name in this session. |
| Rustup | `rustup 1.29.0 (28d1352db 2026-03-05)` at `C:\Users\josea\.cargo\bin\rustup.exe` | Required | Needs configuration | Add `C:\Users\josea\.cargo\bin` to PATH or open a terminal where rustup updated PATH | Yes in current shell | Installed, but `rustup` is not available by name in this session. |
| MSVC Rust target | `x86_64-pc-windows-msvc` installed | Required | Ready | None after PATH is fixed | No | Default host is `x86_64-pc-windows-msvc`; stable toolchain active/default. |
| Visual Studio Build Tools | Visual Studio Build Tools 2022 `17.14.37502.11`, install path `C:\Program Files (x86)\Microsoft Visual Studio\2022\BuildTools` | Required on Windows | Needs configuration | Modify installation to include Desktop development with C++ | Yes | `vswhere.exe` is present and Build Tools container is installed. |
| Desktop development with C++ | Not detected by `vswhere -requires Microsoft.VisualStudio.Workload.VCTools` | Required on Windows | Missing | Add workload in Visual Studio Installer | Yes | Required by Tauri Windows development. |
| MSVC x64/x86 Build Tools | Not detected; `cl.exe` not found | Required | Missing | Add `MSVC v143 - VS 2022 C++ x64/x86 build tools` | Yes | Recursive search under BuildTools found no `cl.exe`. |
| Windows SDK | Not detected | Required | Missing | Add Windows 10/11 SDK in Visual Studio Installer | Yes | No Windows Kits path/registry entries found. |
| Windows Resource Compiler | `rc.exe` not found | Required for Windows builds | Missing | Install Windows SDK | Yes | Needed by native Windows builds. |
| CMake | Not found | Optional unless a crate requires it | Optional/Missing | Install only if a future dependency requires it | No | Do not install now. |
| WebView2 Runtime | `150.0.4078.65` | Required | Ready | None | No | Detected via registry and `msedgewebview2.exe`. |
| Tauri CLI | Not detected | Needed later | Missing | Add as project dev dependency later | No until wrapper phase | Do not install globally or through Cargo now. |

## Post-Installation Validation Details

Commands run from `C:\Development\MiamiTrailerQuote`:

- `git status`: clean, branch `main`, up to date with `origin/main`.
- `git branch --show-current`: `main`.
- `git remote -v`: `https://github.com/DavrosMTY/miami-trailer-quote.git`.
- `node --version`: `v24.18.0`.
- `npm.cmd --version`: `11.16.0`.
- `rustup --version`, `rustc --version`, `cargo --version`, `rustup show`, and `rustup target list --installed`: failed by command name in the current shell because `.cargo\bin` is not in PATH.
- Absolute-path validation succeeded for Rust:
  - `C:\Users\josea\.cargo\bin\rustup.exe --version`: `rustup 1.29.0 (28d1352db 2026-03-05)`.
  - `C:\Users\josea\.cargo\bin\rustc.exe --version`: `rustc 1.97.1 (8bab26f4f 2026-07-14)`.
  - `C:\Users\josea\.cargo\bin\cargo.exe --version`: `cargo 1.97.1 (c980f4866 2026-06-30)`.
  - `C:\Users\josea\.cargo\bin\rustup.exe show`: default host `x86_64-pc-windows-msvc`; active/default toolchain `stable-x86_64-pc-windows-msvc`.
  - `C:\Users\josea\.cargo\bin\rustup.exe target list --installed`: `x86_64-pc-windows-msvc`.
- `vswhere.exe`: detected Visual Studio Build Tools 2022 `17.14.37502.11`.
- `vswhere -requires Microsoft.VisualStudio.Workload.VCTools`: no matching installation found.
- `vswhere -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64`: no matching installation found.
- Recursive search for `cl.exe`: not found.
- Recursive search for `rc.exe`: not found.
- Windows SDK registry/path checks: not found.
- WebView2 Runtime: detected `150.0.4078.65`.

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

1. Open Visual Studio Installer.
2. Modify `Visual Studio Build Tools 2022`.
3. Select workload `Desktop development with C++`.
4. Ensure these components are selected:
   - `MSVC v143 - VS 2022 C++ x64/x86 build tools`.
   - Windows 10 or Windows 11 SDK.
   - Windows Resource Compiler through the SDK.
   - CMake only if needed later by native dependencies.
5. Fix Rust PATH by opening a fresh terminal after rustup installation or adding this user PATH entry:
   - `C:\Users\josea\.cargo\bin`
6. Verify:

```powershell
rustc --version
cargo --version
rustup --version
rustup show
rustup target list --installed
where.exe rustc
where.exe cargo
```

7. Re-run Build Tools checks after modifying Visual Studio Build Tools.

## Risks

- Environment is not ready to build Tauri until Rust is available on PATH and Microsoft C++ Build Tools/Windows SDK components are installed.
- Visual Studio Build Tools container is installed, but required C++ workload/components are not detected.
- Rust is installed with the correct MSVC target, but this shell cannot run `rustc`, `cargo`, or `rustup` by name.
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

Blocking requirements still missing or not configured:

- Rust/rustup/cargo are installed but not available in PATH in this shell.
- Desktop development with C++ workload.
- MSVC x64/x86 Build Tools.
- Windows SDK.
- Windows Resource Compiler.

Ready requirements:

- Git repository outside OneDrive.
- GitHub remote configured to `https://github.com/DavrosMTY/miami-trailer-quote.git`.
- Node.js.
- npm.
- Rust stable MSVC toolchain installed at `C:\Users\josea\.cargo\bin`.
- Rust target `x86_64-pc-windows-msvc`.
- Visual Studio Build Tools 2022 container installed.
- WebView2 Runtime.
