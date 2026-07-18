# SQLite Implementation Roadmap

Date: 2026-07-18

Implementation update: phase 3D.2 is complete on `feature/sqlite-plugin-bootstrap`. Plugin 2.4.0 is registered with SQLite-only Rust support, capability is limited to `main`, the fixed app-data URL passes CRUD/close checks in dev, release, and an installed NSIS copy, and LocalStorage remains active. See `SQLITE_PLUGIN_BOOTSTRAP.md`, `SQLITE_PLUGIN_SECURITY.md`, and `SQLITE_BOOTSTRAP_QA.md`. Later phases remain unimplemented.

Phase 3D.3 update: schema migrations, isolated SQLite repositories, exact cents/basis-points utilities, native transaction batching, QA database tests, and dev/release repository smokes are complete on `feature/sqlite-schema-repositories`. LocalStorage remains active; import and activation remain pending.

Each phase is a separate reviewable task. No phase is implemented here.

## 3D.2 — Minimal plugin installation and proof

**Objective:** install the official Tauri SQL plugin with least privilege and prove a fixed app-data SQLite connection in development and installed Windows builds without changing the active provider.

**Expected files:** `package.json`, lockfile, `src-tauri/Cargo.toml`, Cargo lockfile, Rust plugin initialization, capability JSON, a narrowly scoped connection probe, and phase-specific tests/docs. No production repository.

**Validation:** plugin version compatibility; generated permission inspection; path assertion; create/open/close disposable test DB only; dev/release/NSIS smoke; no arbitrary path; current 56+ checks remain green.

**Approval:** fixed path works per user and capability is minimal while LocalStorage remains active.

**Risks:** Tauri permission identifiers/version drift, installer-only path behavior, bundling mismatch.

## 3D.3 — Migrations and SQLite repositories

**Objective:** implement migration runner, schema, customer/quote/settings repositories, money boundary, counter transaction, and contract parity while provider remains opt-in/test-only.

**Expected files:** versioned SQL resources/manifest, migration runner, SQLite repository modules, mapping utilities, repository contract tests, fixture database helpers.

**Validation:** migration atomicity/checksums; fresh and upgrade paths; FK/integrity checks; repository parity; quote-number concurrency; exact cents; query-plan/index tests; rollback-from-backup simulation.

**Approval:** all repository contracts and invariants pass with no UI/runtime default change.

**Risks:** mixed quote shapes, double rounding, JSON/column drift, SQLite locking.

## 3D.4 — LocalStorage to SQLite importer

**Objective:** implement automatic, idempotent, non-destructive transactional import and redacted verification report.

**Expected files:** importer/orchestrator, legacy/v2 normalizers, fingerprint/report utilities, test fixtures for corrupt/duplicate/partial data, import UI/status only if minimally required.

**Validation:** every policy case in `SQLITE_MIGRATION_STRATEGY.md`; repeat import; crash/failure injection; exact counts/IDs/numbers/totals/hashes; no source deletion; PII-free logs.

**Approval:** representative real-data copies import with zero rejection and explainable warnings; rollback verified.

**Risks:** unobserved legacy variants, invalid dates/money, large payload memory, accidental repricing.

## 3D.5 — Provider activation and QA

**Objective:** add the provider state machine and atomically activate SQLite only after migration/import verification.

**Expected files:** provider selector/state store, initialization/recovery controller, targeted UI status/error surface, integration/smoke tests, updated architecture docs.

**Validation:** clean install, existing-user upgrade, interrupted startup, unavailable DB, incompatible/newer schema, post-cutover failure, multi-launch locking; dev/release/NSIS and full regression suite.

**Approval:** SQLite is sole writer after cutover; LocalStorage is read-only backup; no silent stale fallback or permanent dual-write.

**Risks:** startup loops, divergent writes, unsafe fallback, installed-profile LocalStorage visibility.

## 3D.6 — Backup, recovery, and closure

**Objective:** implement verified backup retention, restore/recovery UX and operational documentation, then close the migration window safely.

**Expected files:** narrowly scoped backup service/permissions, manifest/retention utilities, recovery controller/UI, restore tests, support/runbook docs, optional export contract.

**Validation:** live-WAL-safe backup; hash/integrity verification; disk-full/locked-file tests; atomic restore; quarantine; retention; uninstall/update manual QA; PII redaction.

**Approval:** recovery drill succeeds on installed Windows build and retention/security policy has owner sign-off.

**Risks:** backup corruption, overly broad filesystem permission, disk consumption, users mistaking uninstall for secure deletion.

## Cross-phase gates

- Never change prices, calculations, PDF, updater, languages, UI design, or attachments as part of SQLite work.
- One active writer only.
- Preserve historical snapshots; never rebuild old quotes from live catalog data.
- Each phase ships its own rollback and installed-app validation evidence.
- Human approvals listed in `SQLITE_ARCHITECTURE.md` must be resolved before provider activation.
# Estado fase 3D.4

Implementado el importador controlado localStorage → SQLite, su migración, fixtures, pruebas y smoke aislado. Pendiente para una fase posterior: decisión explícita de activación/fallback; no se implementó dual-write.
# Phase 3D.5A update

The SQLite activation coordinator and advisory provider gate are implemented. Permanent service activation remains intentionally deferred.
# Provider-active milestone

Phase SQLite 3D.5B activates SQLite behind the central selector. Automatic backup, white-label work, and localStorage deletion remain out of scope.

The 3D.5B QA correction separates four contexts: isolated importer, activation gate, active SQLite provider, and explicit localStorage fallback. Historical smoke assertions no longer treat an isolated import as evidence that the activated runtime uses localStorage.
# Phase 3D.6 status

SQLite backup, validation, restore, recovery classification, retention, isolated QA, and pre-migration/pre-import hooks are implemented on `feature/sqlite-backup-recovery`. White-label, updater, PDF, localization, and licensing remain out of scope.
# Recovery hardening closure

La detección pre-open, identidad de instalación, política de restore y readiness CDP cierran la fase SQLite 3D.6B. White-label queda fuera de este cambio.
