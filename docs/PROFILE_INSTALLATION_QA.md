# Parallel installation QA

Automated CDP opens both profile executables and verifies identity, catalog, branding, SQLite persistence, prefix, reload, cleanup, console, resources and encoding.

NSIS installation changes the workstation, so `app:smoke:installations:windows` performs the non-destructive model and reports that manual installation is required.

Manual checklist:

1. Install both `dist/*/nsis` packages.
2. Confirm distinct shortcuts and Apps & Features entries.
3. Create `Isolation Miami QA` / `MIA isolation QA` in Miami.
4. Create `Isolation Sample QA` / `SBQ isolation QA` in Sample.
5. Reopen both and confirm each sees only its own records.
6. Confirm distinct AppData, SQLite, backup and recovery paths.
7. Delete only those QA records.
8. Uninstall Sample and confirm Miami remains.
9. Reinstall Sample, uninstall Miami, and confirm Sample remains.

Tauri/NSIS leaves AppData after uninstall; this phase preserves that policy.
