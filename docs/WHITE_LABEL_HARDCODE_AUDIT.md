# White-label hardcode audit (pre-change)

Baseline: `feature/sqlite-recovery-hardening` at `8eda736a0e96428be081d05a04dfaf4d4a355d4d`.

## Classification

| Classification | Locations and examples | 4A decision |
| --- | --- | --- |
| Company identity | `www/data/company-config.js`, visible labels and `<title>` in `www/index.html`, `README.md`, installer helper | Move the runtime values needed by the app into the Miami profile; retain historical documentation and legacy installer helper where changing them is not required by the profile build. |
| Build configuration | `src-tauri/tauri.conf.json`: product name, identifier and window title; package description; bundle output name | Generate a validated Tauri overlay before dev/build. The identifier remains compile-time only. |
| Runtime configuration | `sqlite:miami-trailer-quote.sqlite3`, `MIA`, company/display name, contact, branches and feature availability | Resolve from the immutable active profile. |
| Commercial data | `phase2-branches.json`, provisional catalog/rules/notes, addresses/maps, terms and warranty placeholders | Do not migrate catalog, prices, PDF, terms or warranty in 4A. Profile contact/branches preserve only existing values; missing corporate data remains `null`. |
| Shared technical data | Test fixtures containing `MIA-*`, schema examples, historical QA docs, migration documentation | Keep examples where they test compatibility. Add focused regression coverage that prevents new critical production hardcodes. |
| Not extracted yet | Catalog/pricing branch codes, PDF copy, demo mode data, legacy server/update scripts, Rust recovery filenames coupled to existing Tauri commands | Explicitly deferred unless a production runtime hardcode must be parameterized without changing recovery behavior. |

## Critical production occurrences selected for extraction

- `www/data/company-config.js`: company/application identity, locale, currency, timezone, basic contact and branch.
- `www/services/persistence/sqlite-bootstrap.js`
- `www/services/persistence/active-persistence-provider.js`
- `www/services/persistence/sqlite/sqlite-repository-provider.js`
- `www/services/persistence/sqlite/sqlite-counter-repository.js`
- `www/services/persistence/sqlite/sqlite-backup-service.js`
- `www/services/customer-quote-service.js`
- Runtime document/window title and company labels in `www/index.html`.
- Tauri `productName`, `identifier`, window title and bundle name through generated build configuration.

## Known values preserved

- Product: `Miami Trailer Quote`
- Company display name: `Miami Food Trailer Company`
- Identifier: `com.miamitrailer.quote`
- Database: `miami-trailer-quote.sqlite3`
- Quote prefix: `MIA`
- Locale/currency/timezone: `en-US`, `USD`, `America/New_York`

No real customer records, catalog prices, migrations, backups or recovery data are modified by this phase.
