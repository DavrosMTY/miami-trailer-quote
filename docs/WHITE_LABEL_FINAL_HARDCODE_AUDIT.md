# Final hardcode audit

`npm.cmd run hardcodes:scan` examines tracked runtime and Tauri sources for Miami, MIA,
Sample Brand, SBQ, identifiers, database names, AppData identity and other brand-specific
values. Brand values are allowed inside profiles, fixtures, tests and documentation.

Legacy `www/data/catalog-data.js`, `company-config.js`, `demo-config.js` and `demo-data.js`
remain classified as deferred debt. They must not become white-label configuration sources.
Any new brand value in generic runtime code is classified at least `high`.
