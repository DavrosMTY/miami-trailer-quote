# Guided Quote Builder QA

Technical QA covers preview cancellation, idempotent apply, dismissal reason, restoration, trigger removal without silent deletion, Review, and Ready blocking.

Installed template validation must terminate the process tree before starting a new process; Page reload is not equivalent evidence. See `QUOTE_TEMPLATE_QA.md`.

Phase 5B.1 template tests and smoke commands are specified in `QUOTE_TEMPLATE_QA.md`.

Phase 5A.4 adds pricing/review tests and real UI smoke commands for dev, release, and installed builds. Print destination selection remains a manual Windows action.

Automated coverage is in `tests/guided-quote-builder.tests.js`. It checks identity invariants, resolved defaults, five steps, central state/API, profile catalog use, debounce/single-write guards, metadata, profile isolation, listener policy, bootstrap readiness, draft-list resume, Advanced fallback and UTF-8.

Phase 5A.2 coverage is in `tests/guided-customer-trailer.tests.js`; see `GUIDED_CUSTOMER_TRAILER_QA.md`.

Phase 5A.3 coverage is in `tests/guided-equipment.tests.js`; see `GUIDED_EQUIPMENT_QA.md`.

UI smoke commands:

- `npm.cmd run app:smoke:guided:dev`
- `npm.cmd run app:smoke:guided:release`
- `npm.cmd run app:smoke:guided:installed`

Release QA must confirm SQLite is active, the same MIA quote number resumes after restart, Advanced Builder opens without duplication, and console errors, unhandled rejections, failed resources and CSP violations remain zero. QA cleanup may delete only records created by the smoke run.

Technical Capacity smoke additionally confirms six cards, missing data, no fictitious Miami package, disabled unavailable Apply, restored Review Later, Preview Cancel immutability, idempotent fixture Apply, history choice, and a real new PID for installed restart.

For Technical Capacity, `dev`, `release`, and `installed` are strict launch modes. Installed certification must use the executable registered by the NSIS installation and must fail if only a release artifact is available. A WebView reload is not a process restart.

The final certification requires real clicks on Historical Cancel/Keep/Recalculate and Package Cancel/Keep/Review Later/Remove. Installed JSON evidence records both PIDs, process exit, draft and quote identity, restored decisions, console errors, unhandled rejections, failed resources, CSP violations, and fixture exclusion.
# QA multi-Draft save

QA 0.3.0-qa.10 fixes reuse of catalog equipment across Drafts. `quote_items.id`
identifies a quote-local instance; `catalog_item_id` identifies the product.
Selecting a Possible existing customer switches to Existing Customer, retains its
ID and snapshot, and does not insert another customer. Save failures display a
controlled stage/code/entity/retry/correlation tuple; technical details remain in
QA logs. New-customer creation is compensated if quote persistence fails.
