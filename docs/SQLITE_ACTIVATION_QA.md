# SQLite activation QA

QA mode is explicit: `prepareSqliteActivation({ qa: true })`. It uses only `sqlite:miami-trailer-quote-activation-qa.sqlite3`, returns the session state `sqlite_active`, and still leaves the real provider set to localStorage. The selection is not persisted as a production preference.

Run `npm.cmd run app:smoke:sqlite-activation-gate:dev` or `npm.cmd run app:smoke:sqlite-activation-gate:release`. The smoke creates an isolated fixture, applies migrations, imports, verifies `use_sqlite`, confirms the active provider remains localStorage, repeats preparation without repeating the import, checks counts, checks console/network failures, and removes QA rows.

The QA reset operation only resets in-memory attempt/state diagnostics. It does not delete production or QA databases.
# Gate versus active provider

The activation gate prepares, imports, verifies, and recommends a provider. It does not replace an already-selected global provider by itself. Runtime QA therefore expects the global provider to be `sqlite`, while fallback QA constructs an isolated selector with `keep_localstorage` and verifies `localstorage_fallback` plus its reason code.

