# Tauri Manual QA

## Automated QA Completed

The following checks were automated with WebView2 DevTools Protocol against the real Tauri window.

### Development Mode

Command:

```powershell
npm.cmd run app:dev
```

Observed:

- URL: `http://tauri.localhost/`
- Origin: `http://tauri.localhost`
- Window count: 1
- Document title: `Miami Trailer Quote`
- Console errors after reload: none observed
- Network failures after reload: none observed

Validated:

- Dashboard navigation button exists.
- Clients navigation button exists.
- Quotes navigation button exists and becomes active.
- Theme changed to dark.
- Theme changed to light.
- `data/phase2-branches.json` fetched with `200`, `application/json`, valid JSON.
- `data/phase2-rules.json` fetched with `200`, `application/json`, valid JSON.
- Customer created and saved through the loaded app service.
- Quote created and saved as `Draft` through the loaded app service.
- Saved customer and quote survived window reload.
- Saved customer and quote survived app close and reopen.

### Installed Release

Installer:

```text
C:\Development\MiamiTrailerQuote\src-tauri\target\release\bundle\nsis\Miami Trailer Quote_0.1.0_x64-setup.exe
```

Clean install path:

```text
C:\Development\MiamiTrailerQuoteReleaseInstallTest
```

Observed:

- URL: `http://tauri.localhost/`
- Origin: `http://tauri.localhost`
- Document title: `Miami Trailer Quote`
- Console errors: none observed
- Network failures: none observed

Validated:

- App opens.
- Theme changed to dark and light.
- `data/phase2-branches.json` fetched with `200`, `application/json`, valid JSON.
- `data/phase2-rules.json` fetched with `200`, `application/json`, valid JSON.
- Customer created and saved.
- Quote created and saved as `Draft`.
- Saved customer and quote survived app close and reopen.

## Requires Manual QA

The automated validation used the application's loaded services and navigation buttons from inside the WebView. The following exact UI workflows should still be checked by a human before declaring the desktop wrapper production-ready:

1. Open the installed app normally from Windows.
2. Use the visible UI to create a client from the intended client screen or flow.
3. Confirm the client appears in `Clients`.
4. Use the visible UI to create a quote from `New Quote`.
5. Select trailer size using the visible selector.
6. Select food concept using the visible selector.
7. Add equipment using the visible controls.
8. Save as `Draft` using the visible button.
9. Open `Quotes`.
10. Open the saved quote from the visible list.
11. Edit the quote through the visible UI.
12. Reload or close/reopen the app.
13. Confirm the edited visible quote remains.
14. Confirm print/PDF/export behavior separately.

These are manual because the current task did not introduce a browser automation framework or app-specific test IDs for reliable form-level UI automation.
