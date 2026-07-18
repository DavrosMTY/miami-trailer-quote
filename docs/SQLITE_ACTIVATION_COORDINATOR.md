# SQLite activation coordinator

`sqlite-activation-coordinator.js` owns startup preparation and provider recommendation. It detects Tauri, opens `sqlite:miami-trailer-quote.sqlite3`, applies migrations, inspects localStorage, imports when necessary, verifies readiness, persists non-PII metadata, and closes the database.

Public operations are `inspectActivationState`, `initializeSqlitePersistence`, `prepareSqliteActivation`, `verifySqliteReadiness`, `getProviderRecommendation`, `getActivationDiagnostics`, and the QA-only `resetActivationSessionState`.

Preparation is single-flight and limited to three attempts per session. Failures are visible through controlled reason codes and retain the technical cause only through the optional development callback. Runtime startup is non-blocking. The normal provider is never reassigned.

The empty-source path is valid: migrations complete, optional theme/palette settings are copied, and the coordinator reports that no business import was needed. A completed matching fingerprint receives a lightweight count check and is not imported again.

