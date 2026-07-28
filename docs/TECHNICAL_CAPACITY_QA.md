# Technical Capacity QA

## Runtime interaction boundary

The QA runtime may tag a newly created Draft with `qaCertification` and `qaSessionId`; it must not disable navigation or Draft preparation. Send, commercial approval/ready transitions, and non-QA duplication may be restricted only for an individually tagged QA quote, never globally. Version 0.3.0-qa.8 keeps the banner outside the New Quote hit target and restores normal interaction after the status dialog closes.

Automated coverage validates configuration, optional legacy metadata, unit safety, confidence/status vocabulary, electrical voltage groups and dedicated circuits, gas BTU, ventilation clearances, space placement, known weight, plumbing review, profile isolation, preview immutability, apply validation, diagnostics, and UTF-8.

Required real UI smoke must verify Cancel is read-only, package application is idempotent and priced by `profilePricingService`, changes reanalyze, autosave/reopen restores analysis and decisions, the quote number remains stable, and console errors, unhandled rejections, failed resources, CSP violations, and mojibake are zero.

Miami currently has catalog dimensions but no trustworthy electrical load, BTU, weight, payload, clearances, or package capacity data. Those results are intentionally incomplete/review-required.

Complete Apply coverage uses clearly named QA-only fixtures in tests; fixtures never enter Miami profile data or releases. The dedicated dev, release, and installed smoke paths must interact with Technical Capacity UI and report restart, restoration, duplicate count, pricing provenance, Advanced Builder differences, cleanup, and zero runtime errors.

## Installed certification correction (0.3.0-qa.6)

The earlier command could label an installed invocation as `release`: the wrapper represented release as an omitted argument, while the CDP runner reduced every non-dev launch to release. `--installed` only changed a guessed executable path. It did not prove NSIS identity, version, process exit, or installation origin.

Mode selection is now mutually exclusive. Installed mode resolves only an NSIS installation outside repository `target/release` and `dist`, validates Windows product/version metadata, and fails without fallback. `app:smoke:technical-capacity:installed:diagnose` is read-only and reports the release installer, installed executable, matching processes, fixture state, and blockers.

The test fixture remains test-only JavaScript state in `tests/technical-capacity.tests.js`; it is never written to `profiles/miami-trailer`, generated profile data, or production releases. A final certification is valid only when the generated evidence records actual UI clicks, full process termination, a different PID, restored draft and quote number, zero runtime failures, and disabled/removed QA state.
## Final UI certification

QA fixtures remain test-only and never alter the Miami profile or packaged catalog. The UI suite covers Historical Cancel, Keep Historical restore, Recalculate preview/apply, previous snapshot, Remove Cancel, Keep Package restore, Review Later restore, Remove Package, pricing delta, equipment preservation, Ready updates, and manipulated identifiers. Installed evidence must contain an exited initial PID, a different new PID, the same draft ID and quote number, and restored decisions; a WebView reload is not accepted as process evidence.
# Certificación instalada manual

El cierre instalado de Technical Capacity se ejecuta con [TECHNICAL_CAPACITY_MANUAL_CERTIFICATION.md](TECHNICAL_CAPACITY_MANUAL_CERTIFICATION.md). Los smokes automáticos no sustituyen clics, cierre físico, PID nuevo ni restauración observada.
