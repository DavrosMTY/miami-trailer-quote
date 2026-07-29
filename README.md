# Miami Food Trailer Quote

QA13 adds saved-draft recovery, commercial statuses, duplication, revisions, privacy-checked client documents, and immutable sent snapshots. See `docs/QUOTE_LIFECYCLE_ARCHITECTURE.md`.

QA12 adds a profile-isolated Commercial Catalog Registry and Price Book, controlled CSV/JSON import commands, Catalog & Pricing workspace, and Price Research Queue. Use `npm.cmd run commercial-data:template`; no XLSX dependency or web scraping is included.

The verified technical data registry is documented in `docs/TECHNICAL_DATA_REGISTRY_ARCHITECTURE.md` and `docs/TECHNICAL_DATA_IMPORT.md`. Existing Miami values remain legacy/unverified; missing capacity is never inferred.

QA release `0.3.0-qa.10` supports multiple QA Drafts in one Technical Capacity certification session. Quote-item instance IDs are scoped to their quote, Existing Customer remains snapshot-only, failed new-customer saves are compensated, and structured QA save errors include stage, controlled code, retryability, entity, and correlation ID. Use `qa:capacity:manual:status`, `qa:capacity:manual:scenario-diagnose`, and the read-only `qa:capacity:manual:save-diagnose`. The installed smoke does not imply a PASS for the complete manual certification.

Profile-driven Technical Systems recommendations are advisory company configuration; they do not guarantee inspection approval. See `docs/TECHNICAL_RULES_ARCHITECTURE.md`.

Technical Capacity now presents six commercial planning domains, readable details, explicit Preview/Apply/Keep Current/Review Later/Remove decisions, history snapshots and Ready integration. Miami intentionally shows `No compatible package available` until a complete, active, priced package exists; QA-only fixtures validate Apply without changing production catalog data.

Changed technical data now opens a Historical Analysis consent dialog with Keep, Recalculate comparison, and Cancel. Packages that may no longer be required use a separate Keep, Remove, Review Later, and Cancel dialog; prior snapshots and quote identity are preserved.

New Quote includes conditional profile-isolated Draft continuation and accessible Change/Remove Template dialogs. Template smoke commands exercise visible UI controls rather than service-only calls.

Phase 5B.1 adds reusable profile-driven food-concept templates with preview, estimated pricing, idempotent apply, merge/replace/remove behavior, favorites, recent use, and preserved manual overrides. See `docs/GUIDED_QUOTE_TEMPLATES.md`.

Phase 5A basic is complete: Customer, Trailer, Equipment, Pricing, Review, Draft persistence, and printable preview. Templates and technical automation belong to Phase 5B. Local Edition continues with SQLite; Team Cloud remains deferred.

Quote documents are profile-driven through `documents/`: branding, visible sections, print theme, terms and safe filename patterns are resolved into a snapshot-based model. See `docs/WHITE_LABEL_DOCUMENTS.md` and run `npm.cmd run documents:samples` or `npm.cmd run test:documents`.

Catalog, pricing and commercial rules are profile-driven through `catalog/`, `pricing/` and `rules/`. See `docs/WHITE_LABEL_CATALOG.md`, `docs/PROFILE_PRICING.md` and `docs/PROFILE_BUSINESS_RULES.md`.

Text files must be UTF-8 without BOM. See `docs/TEXT_ENCODING.md` and run `npm.cmd run text:encoding:check` before building.

Generate isolated packages with `profile:package:miami` and `profile:package:sample`; outputs live under `dist/<profileId>`. See `docs/PROFILE_BUILD_COMMANDS.md`.

## White-label profile configuration

Phase 4A selects a validated company profile at build time. The current/default profile is `miami-trailer`.

```powershell
npm.cmd run profile:list
npm.cmd run profile:validate
npm.cmd run profile:show
$env:APP_PROFILE = 'miami-trailer'
npm.cmd run app:build:profile
```

See `docs/WHITE_LABEL_ARCHITECTURE.md` and `docs/PROFILE_BUILD_SELECTION.md`. Generated profile artifacts are reproducible and ignored by Git.

Branding is profile-driven through `profiles/<profile>/branding.json` and local PNG/ICO assets. See `docs/WHITE_LABEL_BRANDING.md`, `docs/BRANDING_SCHEMA.md` and `docs/BRAND_ASSET_REQUIREMENTS.md`.

Local quote builder for Miami Food Trailer.

## Current Scope

- Single provisional location: Miami, Florida.
- Currency: USD.
- Primary language: English.
- Future secondary language: Spanish.
- Data is temporary demo data based on the previous quote builder structure.

## Run

Desktop development mode:

1. Install the prerequisites documented in `docs/TAURI_ENVIRONMENT_AUDIT.md`.
2. Run `npm.cmd install`.
3. Run `npm.cmd run app:dev`.

Desktop Windows build:

1. Run `npm.cmd test`.
2. Run `npm.cmd run app:build`.
3. The test NSIS installer is generated under `src-tauri/target/release/bundle/nsis/`.

Recommended file mode:

1. Double click `START_APP_V1.cmd`.
2. The app opens `www/index.html`.

Optional server mode:

1. Run `START_APP_V1.cmd server`.
2. Open `http://localhost:8090`.

## Demo Mode

Demo mode is centralized in `www/data/demo-config.js`.

The normal application does not enter demo mode automatically. For a demo-only branch or package, enable it explicitly by setting `const DEMO_MODE = true` in that file, or by setting `window.DEMO_MODE = true` before `www/data/demo-config.js` loads.

When enabled, the app shows a demo banner and uses the shared demo guards to disable real persistence, external requests, email sending, destructive actions, private endpoints, and sensitive configuration export/reset behavior.

Demo visual identification includes:

- Header badge.
- Banner text: `Demo version — Data shown is fictional and changes may not be saved.`
- Browser title prefixed with `Demo -`.
- Demo metadata tags.
- Settings/About demo card.
- Quote view demo indicator.

Demo data is centralized in `www/data/demo-data.js` and includes fictional leads, clients, quotes, appointments, inventory, trailer sizes, equipment, concepts, financing examples, dashboard metrics, notifications, and sales pipeline rows. Demo contacts use `example.com` emails and `(555) 010` example phone numbers.

## Main Files

- `www/index.html`: main application.
- `www/data/company-config.js`: centralized company and Miami location configuration.
- `www/data/catalog-data.js`: temporary demo catalog and quote templates.
- `www/services/quote-calculation-engine.js`: pure quote calculation engine.
- `www/services/catalog-service.js`: provisional catalog access layer.
- `www/services/customer-quote-service.js`: local customer and quote persistence services.
- `www/data/provisional-catalog.js`: centralized provisional demo catalog.
- `www/data/phase2-branches.json`: Miami-only location overrides.
- `www/data/phase2-rules.json`: Miami-only demo rules.
- `www/logo-placeholder.svg`: replaceable placeholder logo.
- `data/quotes.json`: local quote storage for optional server mode.
- `data/settings.json`: local settings for optional server mode.
- `package.json`: npm scripts for tests and Tauri desktop commands.
- `src-tauri/`: minimal Tauri 2 desktop wrapper.

## Desktop Wrapper

The current desktop wrapper is intentionally minimal:

- Tauri 2.
- Product name: Miami Food Trailer Quote.
- Identifier: `com.miamitrailer.quote`.
- Frontend: packaged directly from `www/`.
- No frontend framework, bundler, SQLite, updater, native filesystem access, shell access, or broad network capability.
- Existing browser `localStorage` persistence is unchanged for this phase.

Useful commands:

```powershell
npm.cmd run app:dev
npm.cmd run app:build
npm.cmd test
```

Known desktop limitations for later phases:

- Print/export behavior still needs interactive desktop QA.
- Production persistence still needs migration away from browser `localStorage`.
- The installer is not signed yet.
- The updater is not configured yet.

Compatibility reports:

- `docs/TAURI_COMPATIBILITY_REPORT.md`
- `docs/DESKTOP_QA_CHECKLIST.md`
- `docs/EXTERNAL_DEPENDENCIES.md`
- `docs/OFFLINE_BEHAVIOR.md`
- `docs/PERSISTENCE_ARCHITECTURE.md`
- `docs/LOCALSTORAGE_REPOSITORY.md`
- `docs/SQLITE_MIGRATION_PREPARATION.md`

## Notes

Do not treat the demo catalog, prices, or equipment list as final client data.
Replace logo, website, address, phone, email, inspection rules, catalog, and pricing after client approval.

## Quote Calculation Engine

The quote calculation logic lives in `www/services/quote-calculation-engine.js`.

The UI should not calculate commercial totals directly. Screens prepare quote input data and call `quoteCalculationEngine.calculateQuote(...)`, which returns a full breakdown:

- `basePrice`
- `equipmentSubtotal`
- `additionalFeaturesSubtotal`
- `laborSubtotal`
- `deliverySubtotal`
- `feesSubtotal`
- `grossSubtotal`
- `discountTotal`
- `taxableSubtotal`
- `taxTotal`
- `finalTotal`
- `downPayment`
- `remainingBalance`

Formula:

```text
Base trailer price
+ Equipment subtotal
+ Additional features subtotal
+ Labor or installation
+ Delivery
+ Other fees
- Discounts
= Taxable subtotal
+ Taxes
= Final total

Final total
- Down payment
= Remaining balance
```

Rules are centralized in the engine defaults and in the input passed to `calculateQuote`.

To change taxes, pass `taxEnabled` and `taxRate`, or update the Miami configuration fields in the app configuration panel.

To change down payment, pass:

```js
downPayment: { type: "fixed", value: 1000 }
```

or:

```js
downPayment: { type: "percentage", value: 20 }
```

To add charges, add records to the `fees` array. Fees can be fixed or percentage-based:

```js
fees: [{ type: "fixed", value: 250 }]
fees: [{ type: "percentage", value: 2.5 }]
```

To add discounts, add records to the `discounts` array:

```js
discounts: [{ type: "fixed", value: 500 }]
discounts: [{ type: "percentage", value: 10 }]
```

Discounts are capped so totals do not go below zero unless an explicit rule allows discounts greater than the subtotal. Monetary values are rounded consistently to two decimals and calculated in cents to avoid common floating-point issues.

## Customer And Quote Persistence

The current app uses browser `localStorage` through `www/services/customer-quote-service.js`.

The current app now routes customer, quote, and simple settings persistence through `window.persistenceProvider`.

Components should not access `localStorage` directly. Use:

- `customerService`
- `quoteService`
- `persistenceProvider.settings` for simple preferences

Current capabilities:

- Create quotes.
- Save drafts.
- Edit saved quotes.
- Duplicate quotes.
- Delete quotes with confirmation in the UI.
- Search and filter quotes.
- Change quote status.
- Build a lightweight customer list from saved quotes.
- Recover safely when stored JSON is damaged.

Quote numbers are generated centrally using this format:

```text
MIA-YYYY-0001
```

Example:

```text
MIA-2026-0001
```

Customer structure:

- First name
- Last name
- Business name
- Email
- Phone
- Address
- City
- State
- ZIP code
- Preferred language
- Food concept
- Number of workers
- Financing interest
- Notes

Quote structure:

- Unique ID
- Quote number
- Created date
- Updated date
- Expiration date
- Status
- Customer
- Seller
- Miami branch
- Trailer configuration
- Business concept
- Equipment
- Additional features
- Fees
- Discounts
- Taxes
- Calculation breakdown
- Final total
- Down payment
- Remaining balance
- Notes
- Terms and conditions

Local storage limitations:

- Data is stored only in the current browser/profile.
- Clearing browser data can remove saved quotes.
- There is no multi-user access.
- There is no server backup in file mode.
- It is not appropriate for production customer records.

Recommended database migration path:

1. Keep the `customerService` and `quoteService` method contracts.
2. Keep the repository contracts documented in `docs/PERSISTENCE_ARCHITECTURE.md`.
3. Replace the active localStorage repository with a SQLite repository in a dedicated phase.
4. Migrate existing `miami-trailer-quote-storage-v1` data.
5. Add authentication/sync only in a later stage if a server backend is introduced.

## Final Interface System

The current interface is organized around a Miami-inspired internal design system in `www/index.html`.

Core palette:

- Deep Navy: `#0F2A44`
- Teal: `#00A7A6`
- Coral: `#FF6B5E`
- Seafoam: `#BFEBE3`
- Sand: `#F6F1E8`
- Sky: `#E6F7FB`
- White: `#FFFFFF`

Primary tokens use the `--ds-*` CSS variable namespace. Older quote-builder variables remain mapped for compatibility with inherited modals and quote controls.

Typography:

- Headings: Segoe UI/system stack.
- Body, forms, tables: Segoe UI/system stack.
- Numeric/technical values: Cascadia Mono/system monospace stack.

Core reusable visual patterns:

- `app-shell`, `sidebar`, `topbar`, `main-content`
- `page-header`
- `content-card`
- `metric-card`
- `button`, `ui-btn`, `mini-btn`
- `form-control`, `select-control`, `textarea-control`, `catalog-search`, `catalog-filter`
- `badge`, `status-badge`
- `data-table`, `record-table-wrap`, `record-mobile-list`
- `empty-state`, `loading-state`, `error-state`
- `record-detail-panel`
- `secondary-grid`, `settings-grid`

## Layout And Breakpoints

The app uses these practical responsive thresholds:

- Desktop: above `1180px`
- Laptop/tablet: `1180px` and below
- Drawer/sidebar breakpoint: `860px` and below
- Mobile table/card breakpoint: `560px` and below
- Narrow topbar breakpoint: `430px` and below

Responsive behavior:

- Desktop uses a full sidebar, sticky topbar, and dense tables. The sidebar collapse/expand control lives in the sidebar header.
- Tablet reduces padding and stacks wide quote/dashboard regions.
- Mobile uses a drawer sidebar, compact topbar, card-style records, stacked forms, and modal internal scrolling. The mobile menu button lives in the topbar and changes between open and close states.

## Theme, Motion, And Navigation Behavior

Theme switch:

- The topbar contains one light/dark theme switch.
- The app reads `prefers-color-scheme` on first load.
- The saved user preference is stored as `miami-trailer-quote-theme-v2`.
- The root element uses `html[data-theme="light"]` or `html[data-theme="dark"]`.
- A small early script applies the saved/system theme before the main CSS paints to reduce theme flash.

Motion system:

- Motion tokens use the `--motion-*` namespace in `www/index.html`.
- Page/view transitions are brief and are applied through `#mainContent.is-view-transitioning`.
- Cards, rows, menus, modals, buttons, skeletons, and existing loading states reuse the same timing tokens.
- `prefers-reduced-motion: reduce` disables nonessential animations and hover movement.

Loading states:

- Existing `loading-state`, `error-state`, `empty-state`, `skeleton`, and button `is-loading` patterns remain the standard.
- Spinners are CSS-only and use the global motion timing.

Responsive navigation:

- Desktop: only the sidebar header button collapses or expands the sidebar.
- Tablet/mobile at `860px` and below: only the topbar menu button opens and closes the drawer.
- The mobile drawer also closes on overlay click, Escape, and route navigation.
- The offscreen mobile sidebar is marked hidden/inert when closed so it is not reachable by keyboard.
- Focus returns to the drawer opener after closing when appropriate.

## Main Screens

- Dashboard: executive metrics, Needs Attention, Today's Appointments, and Recent Quotes.
- Quote builder: progressive steps for Customer, Trailer, Concept, Equipment, Additional Features, Pricing, and Review.
- Quotes: compact list, filters, responsive cards, detail panel, edit, duplicate, status, delete.
- Clients: compact list, responsive cards, client detail panel.
- Secondary pages: Leads, Appointments, Inventory, Tools, Catalog, Settings.

Leads, Appointments, Inventory, and part of Tools are visual/provisional surfaces only. They intentionally do not present fake operational data as real records.

## Final Shell Structure

Sidebar:

- Workspace: Dashboard, Leads, Quotes, Clients, Appointments.
- Operations: Inventory, Catalog, Tools.
- System: Settings.
- Desktop uses one sidebar collapse control in the sidebar header.
- Tablet/mobile uses one topbar menu control for the drawer.
- The sidebar is navigation-only. It does not contain quote fields, customer fields, trailer selectors, forms, or embedded quote setup controls.

Topbar:

- Responsive navigation control when applicable.
- Compact search input.
- One primary `New Quote` action.
- Notifications icon.
- One theme switch.
- Compact user profile menu.
- Miami branch context and version live inside the user/settings context instead of as permanent highlighted badges.

Dashboard:

- The dashboard is task-oriented and intentionally does not show the full quote form.
- Removed standalone Quick Quote, Recent Clients, Tools grid, and decorative pipeline modules.
- Advanced quote and pipeline work belongs in the Quotes page.

## Interface Refinement Rules

Typography:

- Page title: `30px`.
- Section title: `20px`.
- Card title: `15px`.
- Body: `14px`.
- Secondary text: `12px` to `13px`.
- Labels: `12px`.
- Use regular or medium text for body, labels, rows, and secondary data.
- Reserve semibold/bold for titles, primary actions, active states, and important numbers.

Spacing and controls:

- Shared input/button height: `38px`.
- Large controls: `42px`.
- Compact controls: `32px`.
- Mobile touch targets remain promoted to `44px` where needed.
- Shared card/section padding is kept compact and consistent.

Cards and borders:

- Page level uses the page background without borders.
- Section level may use one subtle surface and internal dividers.
- Interactive elements keep clear borders/focus states.
- Avoid cards inside cards and avoid default shadows on every section.
- Shadows are reserved for dropdowns, modals, drawers, tooltips, and floating panels.

Tables:

- Headers are normal case and discreet.
- Rows are compact.
- Status badges are compact and reserved for real state.
- Numeric values use tabular numerals where styled.
- Quotes and Clients switch to card-style records on mobile.

## Changing Brand Assets

Change company identity in:

- `www/data/company-config.js`

Important fields:

- `companyName`
- `applicationName`
- `branch`
- `currency`
- `timezone`
- `logo`
- `website`
- `mapsUrl`
- `colors`

To change the logo:

1. Add the new image file under `www/`.
2. Update `logo` in `www/data/company-config.js`.
3. Keep the file path relative to `www/index.html`.

To change colors:

1. Prefer editing the `--ds-*` tokens in `www/index.html`.
2. For company defaults, update the `colors` object in `www/data/company-config.js`.
3. Avoid hardcoding new colors inside page sections unless they are generated visual assets or legacy quote/floor-plan internals.

To change images:

- Keep image dimensions responsive and avoid using visual reference screenshots as application backgrounds.
- The simplified dashboard no longer depends on a decorative Quick Quote image.
- Add or replace product imagery only after final approved assets exist.

## Accessibility And Responsive Notes

Reviewed viewports:

- `1440px`
- `1280px`
- `1024px`
- `768px`
- `430px`
- `390px`

Current accessibility support:

- Visible focus ring.
- Mobile sidebar closes with Escape and restores focus.
- Configuration and palette modals use dialog semantics, focus handling, focus restoration, and Escape close.
- Primary controls have accessible names.
- Mobile record tables convert to cards.
- No horizontal overflow was detected in the final reviewed routes.

## Known Limitations

- The app is still mostly a single large `www/index.html`; deeper cleanup should happen after PDF work or during a dedicated architecture pass.
- Several inherited internal names still mention dealership/branch logic because the quote engine and catalog data still depend on those compatibility contracts.
- `www/data/catalog-data.js` still contains multi-branch legacy pricing maps. Miami is the active company branch, but a final data migration is still pending.
- `www/dealerships_v4_1.html` is still referenced by the Inspection Info action. It has been converted to a Miami placeholder, not a final compliance page.
- Data persistence is browser-local `localStorage`.
- No formal npm lint/typecheck/build pipeline exists in this repository yet.

## Pending Before Production

- Replace placeholder logo with final approved logo.
- Replace demo catalog, prices, fees, inspection notes, and terms with approved Miami data.
- Replace localStorage persistence with server-backed storage.
- Add authentication and user permissions.
- Add a formal build/lint/typecheck toolchain if the project is migrated from static HTML to a bundled app.
- Replace provisional document terms/contact data after legal and client approval; native unattended PDF export remains optional future work.
- Perform a dedicated legal/compliance review for taxes, terms, and inspection language.
# Profile release

Create an auditable QA build with:

```powershell
npm.cmd run release:profile -- --profile miami-trailer --version 0.1.0 --channel qa
```

Results are written to `dist/releases/<profile>/<version>/<channel>/`. See `docs/WHITE_LABEL_RELEASE_PIPELINE.md` for prerequisites, options, approval rules and recovery.
# Final white-label audit

Run `npm.cmd run audit:all` for the consolidated phase 4G gate. Create a non-overwriting client
draft with `npm.cmd run profile:create -- --profile <profileId>`, then follow
`docs/NEW_CLIENT_ONBOARDING_CHECKLIST.md`. A generated draft is intentionally incomplete and
cannot be released until its unique identity and reviewed configuration are supplied.
# Guided Quote Builder

Miami Food Trailer Quote now defaults to a five-step Guided Quote Builder (Customer, Trailer, Equipment, Pricing and Review). Drafts autosave to the existing profile-isolated SQLite database and can be continued from Quotes. The existing Advanced Quote Builder remains available from Review.

See `docs/GUIDED_QUOTE_BUILDER_ARCHITECTURE.md` and `docs/GUIDED_QUOTE_BUILDER_QA.md`.

Customer now supports Existing/New workflows, search, recent records, duplicate warnings and compact optional details. Trailer selection is generated from the active profile, priced through the pricing service and can show deterministic concept/team-size recommendations.

Equipment now supports profile categories, debounced local search, Add/Remove, safe quantities, selected-item subtotals, technical detail disclosure, profile-scoped Favorites and ten Recent selections.
### Technical Capacity installed QA

Use `npm.cmd run app:smoke:technical-capacity:installed:diagnose` to inspect the expected `0.3.0-qa.6` NSIS artifact and installed application without changing QA data. `npm.cmd run app:smoke:technical-capacity:installed` is strict: it never substitutes `target/release`, `dist`, dev, or a manually opened WebView.
# Technical Capacity manual QA

Para certificar la aplicación instalada `0.3.0-qa.6`, empiece con `npm.cmd run qa:capacity:manual:prepare` y siga `docs/TECHNICAL_CAPACITY_MANUAL_CERTIFICATION.md`. No ejecute este flujo sobre production.
# QA runtime harness

Technical Capacity installed manual certification uses the QA-only, expiring runtime harness documented in `docs/TECHNICAL_CAPACITY_QA_RUNTIME_HARNESS.md`. It is not part of production and does not imply a certification PASS.
