# SQLite Bootstrap QA

Date: 2026-07-18

## Automated results

| Validation | Result |
| --- | --- |
| `npm.cmd test` | Passed, 64 checks (56 preserved + 8 new) |
| General dev smoke | Passed |
| SQLite dev smoke | Passed |
| Release/NSIS build | Passed |
| General release smoke | Passed |
| SQLite release smoke | Passed |
| Clean-path installed general smoke | Passed |
| Clean-path installed SQLite smoke | Passed |
| Console errors | 0 |
| Failed resources | 0 |

The bootstrap opened the database, created `mtq_sqlite_bootstrap_check`, inserted one technical row, selected and verified it, deleted it, confirmed zero matching rows, and closed the connection. Repeated runs passed and left no accumulated QA rows.

## Location

Logical URL: `sqlite:miami-trailer-quote.sqlite3`.

Observed Windows location: `%APPDATA%\com.miamitrailer.quote\miami-trailer-quote.sqlite3`. The controlled smoke resolved this inside the current user's roaming application-data directory. It was not created in the repository, next to the executable, in `www`, in `src-tauri`, or in a temporary directory. The NSIS bundle contains the application payload, not the runtime-created database.

## Installation and uninstall observation

NSIS installed successfully to a new clean test directory and both installed-app smokes passed. Silent uninstall returned success and removed that installation directory. The SQLite file remained in application data. This is expected user-data preservation behavior for the current installer. No uninstall-time data deletion was implemented, and the QA process did not delete the database.

## Commands

```powershell
npm.cmd test
npm.cmd run app:smoke:dev
npm.cmd run app:smoke:sqlite:dev
npm.cmd run app:build
npm.cmd run app:smoke:release
npm.cmd run app:smoke:sqlite:release
```

The active provider remained `localStorage` in every runtime check. Theme/palette behavior and the async LocalStorage customer/quote service path remained operational. No dual-write occurred and no real data was written to SQLite.
