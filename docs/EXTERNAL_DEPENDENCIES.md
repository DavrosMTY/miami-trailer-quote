# External Dependencies

Date: 2026-07-17

Branch: `feature/tauri-compatibility`

## Runtime Dependencies

The packaged desktop app is designed to load its core UI from bundled files under `www/`.

Required at runtime:

- Tauri WebView2 runtime on Windows.
- Local bundled frontend files from `www/`.
- Existing browser `localStorage` profile for current persistence.

No CDN font dependency remains in `www/index.html`.

## Optional Online Services

### Nominatim / OpenStreetMap

Purpose:

- Geographic suggestions in the branch finder.

Endpoint:

```text
https://nominatim.openstreetmap.org/search
```

Runtime behavior:

- Online-only.
- Uses a 5500 ms timeout.
- Failure is non-blocking.
- Users can continue by typing an address manually.

Data sent:

- The typed location query.
- Static query parameters: `format=jsonv2`, `addressdetails=1`, `countrycodes=us`, and result limit.

### Google Maps

Purpose:

- Opens maps and directions in the user's external browser.

Allowed Tauri opener scope:

```text
https://www.google.com/maps/**
```

### Business Shortcuts

These links are allowed only through the Tauri opener allowlist:

- `https://lucid.app/**`
- `https://centralusdtapp45.epicorsaas.com/**`
- `https://partner.clicklease.com/**`
- `https://app.hubspot.com/**`

## Build-Time Dependencies

- npm registry packages from `package-lock.json`.
- Rust crates from `src-tauri/Cargo.lock`.
- Tauri CLI.
- Tauri opener plugin.
- Visual Studio Build Tools / MSVC.
- Windows SDK.
- NSIS bundling through Tauri.

These are not runtime browser/CDN dependencies of the packaged frontend.

## Security Notes

- No broad `https://**` opener permission is configured.
- No `fs`, `shell`, or `process` capability is enabled.
- CSP is configured with `default-src 'self'`.
- CSP allows `connect-src 'self' https://nominatim.openstreetmap.org`.
- CSP still includes `'unsafe-inline'` because the current app remains a large legacy single-file HTML surface with inline scripts and handlers. Reducing this should be a later hardening phase.
