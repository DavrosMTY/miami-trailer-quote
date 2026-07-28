# Technical Rules QA

`tests/technical-rules.tests.js` covers schema, active/inactive rules, enums, references, triggers, deterministic order, pricing, integer cents, preview cancellation, apply, idempotency, dismissal reason, restoration, trigger removal, and safety limits.

Miami active rules: ventilation, fire suppression review, gas review, electrical review, and plumbing/water review. Water-tank sizing is inactive because reliable demand metadata is unavailable.

Run the required encoding, full test, profile validation, audit, three technical smoke, release QA, and final encoding commands before delivery.
