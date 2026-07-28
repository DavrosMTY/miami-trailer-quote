# Guided Customer and Trailer QA

Automated checks cover existing/new mode, search, recent customers, duplicate warnings, validation, customer identity and snapshots, update scope, incomplete Drafts, active profile trailers, pricing service, recommendations, trailer changes, summary, autosave, restoration, Advanced compatibility, isolation, security and UTF-8.

UI smoke commands:

- `npm.cmd run app:smoke:guided-customer-trailer:dev`
- `npm.cmd run app:smoke:guided-customer-trailer:release`
- `npm.cmd run app:smoke:guided-customer-trailer:installed`

The smoke uses UI events for search, Existing/New selection, customer entry, concept, team size, recommendation, trailer selection, save, resume and Advanced fallback. It removes only its QA quote and customers.

The current automated persistence boundary restarts the WebView during a smoke run. Separate dev, release and installed executions start fresh application processes against the same SQLite contract; a single-script kill-and-resume sequence remains a physical QA item.
