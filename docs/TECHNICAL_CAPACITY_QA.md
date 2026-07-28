# Technical Capacity QA

Automated coverage validates configuration, optional legacy metadata, unit safety, confidence/status vocabulary, electrical voltage groups and dedicated circuits, gas BTU, ventilation clearances, space placement, known weight, plumbing review, profile isolation, preview immutability, apply validation, diagnostics, and UTF-8.

Required real UI smoke must verify Cancel is read-only, package application is idempotent and priced by `profilePricingService`, changes reanalyze, autosave/reopen restores analysis and decisions, the quote number remains stable, and console errors, unhandled rejections, failed resources, CSP violations, and mojibake are zero.

Miami currently has catalog dimensions but no trustworthy electrical load, BTU, weight, payload, clearances, or package capacity data. Those results are intentionally incomplete/review-required.

Complete Apply coverage uses clearly named QA-only fixtures in tests; fixtures never enter Miami profile data or releases. The dedicated dev, release, and installed smoke paths must interact with Technical Capacity UI and report restart, restoration, duplicate count, pricing provenance, Advanced Builder differences, cleanup, and zero runtime errors.
## Final UI certification

QA fixtures remain test-only and never alter the Miami profile or packaged catalog. The UI suite covers Historical Cancel, Keep Historical restore, Recalculate preview/apply, previous snapshot, Remove Cancel, Keep Package restore, Review Later restore, Remove Package, pricing delta, equipment preservation, Ready updates, and manipulated identifiers. Installed evidence must contain an exited initial PID, a different new PID, the same draft ID and quote number, and restored decisions; a WebView reload is not accepted as process evidence.
