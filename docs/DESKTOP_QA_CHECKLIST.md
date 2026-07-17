# Desktop QA Checklist

Date: 2026-07-17

## Automated Checks Completed

Commands:

```powershell
npm.cmd test
npm.cmd run app:build
node scripts\tauri-cdp-smoke.js
node scripts\tauri-cdp-smoke.js --dev
node scripts\tauri-cdp-smoke.js --exe C:\Development\MiamiTrailerQuoteReleaseInstallTest\miami-trailer-quote.exe
```

Results:

- 15 quote calculation tests passed.
- 8 customer/quote service tests passed.
- 6 Tauri frontend smoke checks passed.
- `app:build` succeeded.
- NSIS installer generated successfully.
- Release executable loaded `http://tauri.localhost/`.
- Dev executable loaded `http://tauri.localhost/`.
- Installed executable loaded `http://tauri.localhost/`.
- No console errors were reported by CDP.
- No failed local resources were reported by CDP.
- Theme switch changed `data-theme`.
- Navigation click was accepted.
- Local JSON files loaded.
- `localStorage` round trip passed.
- Offline simulation kept the UI rendered and `localStorage` working.

## Manual QA Still Required

These items need human verification because they involve native dialogs, user-visible browser behavior, or business workflow judgment:

- Print dialog and PDF output from `window.print()`.
- JSON configuration export download.
- SVG floor-plan export download.
- PNG floor-plan export download.
- External browser opening for Google Maps, Lucid, Epicor, ClickLease, and HubSpot.
- Full quote creation through the UI, close app, reopen app, and confirm saved quote remains visible.
- Visual pass on the installed app at common window sizes.

## Known Observations

- The app contains inherited mojibake text in some UI strings. This was not introduced by the Tauri compatibility work and was intentionally left unchanged.
- The installer is unsigned.
- The release build emits one linker stdout warning while creating the import library; the build succeeds.
