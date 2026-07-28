# White-label production readiness

## QA runtime isolation

The 0.3.0-qa.8 certification runtime remains limited to the `miami-trailer` QA channel and an authorized, expiring fixture. Its banner is non-blocking outside its status control, its dialog leaves no body lock or backdrop after close, and session metadata is attached only to Drafts created under that session. No QA fixture or global quote restriction is introduced into production profiles.

Technical recommendations remain advisory; onboarding must validate active rules and targets and must not claim guaranteed inspection compliance.

Guided templates require dev, release, and installed UI smoke, a real installed-process restart, physical installer identity validation, and SHA-256 evidence.

Guided Pricing and Review are available in Local Edition with SQLite. Commercial data and provisional terms still require client approval; Team Cloud is deferred.

## Status: READY_WITH_WARNINGS

The repository-level phase 4G checks pass without a known static blocker. The status is not
`READY` because critical release-specific and physical validations cannot be certified by a
source audit.

## Required before a production client release

- Physical clean-account Windows install, upgrade, side-by-side isolation and uninstall
- Installed runtime CRUD, persistence, printing, theme and complete Quote Builder visual QA
- Release-artifact SQLite integrity, foreign keys, backup, restore and corruption recovery
- Zero console errors, unhandled rejections, failed resources, CSP violations and mojibake
- Client ownership approval for branding/assets and legal/commercial approval for terms/prices
- Code signing decision and documented acceptance if unsigned

`npm.cmd run readiness:report` recomputes repository evidence. `NOT_READY` is returned when a
critical static control is absent; warnings prevent an unconditional `READY`.
# Guided Builder readiness

Phase 5A.1 adds profile-configured Guided drafts using the existing quote domain model and SQLite database. Production promotion still requires successful dev, release and installed UI smokes. Advanced Builder remains available as fallback.

Technical Capacity promotion additionally requires the dedicated installed UI smoke and QA release evidence. Miami intentionally ships no invented capacity package; incomplete metadata is visible and does not become an active recommendation.

The installed certification gate rejects repository release/dist executables, missing or wrong-version installations, unchanged PIDs, incomplete process exit, draft/quote identity drift, missing modal click evidence, runtime errors, duplicate packages, equipment loss, or fixture cleanup failure. Diagnostic output is not certification evidence.
## Technical Capacity final certification

The production profile contains no QA capacity package. Release acceptance requires historical and removal dialogs, persisted decisions, previous snapshots, Ready behavior, real process restart evidence, zero console/unhandled/CSP/resource failures, UTF-8 checks, installer hash, and the existing audit pipeline.
# Guardia de fixtures QA

Una release production y `profile:validate` rechazan `TECHNICAL_CAPACITY_QA_FIXTURE` o `QA_TEST_ONLY_MODE`. La fixture manual vive en SQLite, ligada a Session ID, y nunca en `profiles/miami-trailer`.
