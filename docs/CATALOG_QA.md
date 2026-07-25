# Catalog QA

Run the full test suite, profile validate/show, catalog/profile/branding smokes in dev, the profile build, and all three release smokes.

The catalog smoke verifies Miami counts, categories, cents-normalized pricing, SQLite, quote creation, source snapshot, reload parity, console errors and failed resources.

`sample-brand` contains two trailers and three equipment items with distinct QA prices, tax, down payment, database and prefix. It remains under `_fixtures`.
