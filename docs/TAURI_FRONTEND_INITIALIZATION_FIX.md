# Tauri Frontend Initialization Fix

## Problem

`npm.cmd run app:dev` created the `Miami Trailer Quote` process and one visible window, but DevTools showed the page target as `about:blank`.

A temporary debug-only workaround loaded:

```text
file:///C:/Development/MiamiTrailerQuote/www/index.html
```

That restored part of the UI, but it was incorrect because `file://` gives the page a `null` origin. Fetch calls for local JSON files then failed with `CorsDisabledScheme`.

## Root Cause

The app used `WebviewUrl::App("index.html")`, but the Rust `tauri` dependency did not enable Tauri's `custom-protocol` feature.

Without `custom-protocol`, the internal app protocol used by `WebviewUrl::App` was not active in `tauri dev`, so the WebView stayed at `about:blank`.

## Final Fix

`src-tauri/Cargo.toml` now enables:

```toml
tauri = { version = "2", features = ["custom-protocol"] }
```

`src-tauri/src/lib.rs` creates exactly one `main` window with:

```rust
tauri::WebviewWindowBuilder::new(
    app,
    "main",
    tauri::WebviewUrl::App("index.html".into()),
)
```

There is no debug/release URL split. Debug and release both use `WebviewUrl::App("index.html")`.

`src-tauri/tauri.conf.json` keeps:

```json
"frontendDist": "../www"
```

and the configured window has:

```json
"create": false,
"url": "index.html"
```

## Final Origin

On Windows/WebView2, the Tauri internal origin resolves to:

```text
http://tauri.localhost/
```

Validated in:

- `npm.cmd run app:dev`
- direct release executable
- clean NSIS installation

## Removed Errors

The corrected app no longer loads:

- `about:blank`
- `file://.../www/index.html`
- `origin null`

The corrected app no longer reports:

- `CorsDisabledScheme`
- local JSON `net::ERR_FAILED`
- local JSON `Failed to fetch`
- local JSON `404`

## JSON Verification

Validated through the WebView origin `http://tauri.localhost/`:

| File | Status | Content-Type | JSON parse |
| --- | --- | --- | --- |
| `data/phase2-branches.json` | `200` | `application/json` | Pass |
| `data/phase2-rules.json` | `200` | `application/json` | Pass |

## Validation Summary

- Dev URL: `http://tauri.localhost/`
- Release URL: `http://tauri.localhost/`
- Window count: 1
- Title: `Miami Trailer Quote`
- Scripts from `www/data` and `www/services`: loaded
- Console errors after reload: none observed
- Network failures after reload: none observed
- Theme switch: dark and light confirmed
- Navigation: Dashboard, Clients, and Quotes buttons found; Quotes became active
- Customer save: confirmed
- Quote save: confirmed
- Reload persistence: confirmed
- Close/reopen persistence: confirmed in dev and installed release
