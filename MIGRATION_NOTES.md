# Migration Notes - Brand and Miami Configuration Split

Date: 2026-07-12

## Final Interface Audit And Technical Cleanup

Date: 2026-07-15

## Scope Completed

Performed a final interface and technical cleanup pass after sidebar, topbar, dashboard, visual-noise, typography, spacing, form, and table refinements.

No new functionality, navigation architecture, business logic, quote calculations, services, persistence, catalog data, PDF/print behavior, or validation rules were added or changed.

## Final UI Verification

- Sidebar: navigation-only, grouped as Workspace, Operations, and System.
- Topbar: compact search, one primary `New Quote`, notifications, theme switch, and compact user menu.
- Dashboard: executive metrics, Needs Attention, Today's Appointments, and Recent Quotes.
- Quotes and Clients: compact tables on desktop with responsive mobile cards.
- Leads, Appointments, Inventory, Tools, Catalog, and Settings: existing/provisional pages remain reachable and use the simplified shared visual language.
- New Quote: progressive quote builder preserved with the existing customer fields, trailer selection, concept, equipment, additional features, pricing, and review steps.
- Modals/dropdowns/forms/tables: existing focus, disabled, error, loading, and empty states remain in place.

## Required Checks

- Single primary `New Quote`: OK. The topbar is the only primary action. Other `New Quote` entries are secondary/outline contextual links.
- Single navigation control per context: OK. Desktop uses the sidebar collapse button; tablet/mobile uses the topbar drawer button.
- Sidebar without forms: OK. Sidebar has no inputs, selects, textareas, quote setup, trailer size selector, or customer fields.
- Topbar without redundant location/version badges: OK. Miami and version are inside the user/settings context, not permanent highlighted badges.
- Dashboard without decorative modules: OK. Full Quick Quote, Recent Clients, Tools grid, and old pipeline module are absent.
- Tools page: OK. Tools are shown as labeled rows with status and actions, not ambiguous icon-only shortcuts.
- Visual system: OK. Borders, cards, shadows, bold text, uppercase labels, and badges were reduced in shared UI.
- Tables: OK. Shared tables are compact, normal-case, and use tabular numerals where styled.

## Technical Cleanup Completed

- Removed obsolete sidebar-scoped customer/input/select/textarea CSS left over from the old embedded sidebar quote form.
- Removed obsolete `quick-quote-change` selector references after the full Dashboard Quick Quote module was removed.
- Removed obsolete `tool-tile` selector references after Dashboard tools became a labeled Tools page list.
- Kept base `cust-*`, `cfg-*`, `hq-*`, and inherited quote-builder classes where still referenced by the active New Quote flow and legacy modals.

## Dead Code Review Notes

- The active quote builder still relies on inherited single-file CSS/JS classes and IDs, so broad removal was intentionally avoided.
- `DASHBOARD_DEMO_DATA.tools` remains referenced by the Tools route and was not removed.
- `www/dealerships_v4_1.html` remains referenced by the Inspection Info action and was not removed.
- `www/data/catalog-data.js` still contains legacy multi-branch pricing maps required by the inherited quote engine.
- Some older migration notes describe earlier states and are preserved as historical record; README now documents the current interface.

## Validation Notes

- Phase2 config validation: OK.
- PowerShell healthcheck: OK.
- PowerShell QA checklist: OK.
- Static final UI checks: OK.
  - Sidebar navigation buttons: 9.
  - Sidebar inputs/selects/textareas: 0.
  - Sidebar `New Quote` actions: 0.
  - Topbar primary `New Quote` actions: 1.
  - Dashboard Quick Quote references: 0.
  - Dashboard Recent Clients references: 0.
  - Dashboard Tools references: 0.
- Inline JavaScript parse check through internal Node runtime: OK.
- JS unit tests through internal Node runtime: OK.
  - `quote-calculation-engine.tests.js`: OK.
  - `customer-quote-service.tests.js`: OK.
- Dead-code scan after cleanup: OK for removed `quick-quote-change`, `tool-tile`, and sidebar-form CSS references in active app/README surfaces.
- Browser visual/console validation: blocked by Browser URL policy for local `file://` pages, so responsive screenshots and live console review were not completed in this environment.
- System `node`, `npm`, `deno`, and `bun`: unavailable in PATH.
- Formal lint/typecheck/production build: not available; this static repository currently has no detected npm/TypeScript/build pipeline in the available environment.

## Pending Before PDF Work

- Confirm final logo, company copy, phone, website, terms, and approved Miami catalog/prices.
- Decide whether current localStorage persistence is sufficient for PDF test data or whether sample records should be seeded.
- Keep PDF work separate from additional UI refactors.
- Avoid removing inherited quote-engine classes until PDF output is validated against real quote data.

## Global Visual Noise Reduction

Date: 2026-07-15

## Scope Completed

Reduced visual noise across the existing application shell and operational pages without changing layout structure, routes, business logic, calculations, quote persistence, services, or PDF/print behavior.

## Borders Removed Or Reduced

- Removed default borders from shared page/section surfaces such as `content-card`, `panel-card`, `metric-card`, `placeholder-card`, quote summary panels, record detail panels, and secondary list items.
- Kept borders for inputs, selects, textareas, data tables, dropdowns, modals, active selectable quote templates, focus states, and functional row/table dividers.
- Replaced many heavier `--ds-border` separations with lighter `--ds-divider` lines where a subtle internal division is enough.

## Cards Simplified

- Converted common cards into quieter Level 2 sections with neutral surfaces and no default shadow.
- Removed hover elevation from non-interactive cards, dashboard metric cells, table rows, appointments, and record rows.
- Kept selectable records and quote template choices visually clear through light borders, hover backgrounds, and active focus treatment instead of constant elevation.
- Simplified quote builder surfaces so the main quote area, summary, feature/review cards, and branch settings read as sections rather than nested cards.

## Badges And Icons Reduced

- Made generic badges and catalog tags quieter so they no longer compete with true status badges.
- Preserved colored status badges for status, urgency, warnings, success, errors, and proposal states.
- Reduced decorative teal usage in sidebar navigation icons; teal is now reserved for active navigation and primary actions.

## Light And Dark Mode Changes

- Light mode uses a cleaner page background and softer muted surfaces to avoid too many separated white blocks.
- Dark mode now has clearer separation between page background, sidebar, topbar, surface, elevated surface, and muted surface without relying only on borders.
- Global shadows were reduced and reserved primarily for dropdowns, modals, drawers, tooltips, and focused/floating surfaces.

## Validation Notes

- Phase2 config validation: OK.
- PowerShell healthcheck: OK.
- PowerShell QA checklist: OK.
- Static CSS/documentation inspection: OK for reduced shared borders, card shadows, hover elevation, generic badges, sidebar icon color, quote builder surfaces, record surfaces, catalog cards, and dark/light tokens.
- JS tests were not executed in this phase because `node`, `npm`, `deno`, and `bun` are not available in PATH, and no bundled workspace runtime is configured for this desktop session.
- Formal lint/typecheck/build: not available; this repository currently has no detected npm, TypeScript, or build pipeline in the available environment.

## Typography, Spacing, Forms, And Tables Refinement

Date: 2026-07-15

## Scope Completed

Refined typography, spacing, controls, forms, and tables across the existing interface without changing navigation architecture, page content, form logic, validations, data, services, calculations, persistence, or PDF/print behavior.

## Final Typography Scale

- Page title: `30px`.
- Section title: `20px`.
- Card title: `15px`.
- Body: `14px`.
- Secondary text: `12px` to `13px`.
- Labels: `12px`.

## Weight And Capitalization Changes

- Reduced heavy `800/850` weights in shared cards, dashboard metrics, records, catalog cards, settings rows, quote summary rows, and quote builder sections.
- Kept stronger weights for page titles, major section titles, primary numbers, and active states.
- Changed form labels, table headers, record labels, quote card labels, and pricing configuration labels from uppercase to normal capitalization.
- Preserved uppercase only for small eyebrows, navigation group labels, and selected legacy tool accents.

## Spacing And Controls

- Standard control height reduced to `38px`.
- Large control height reduced to `42px`.
- Compact control height remains `32px`, with mobile touch targets still promoted to `44px`.
- Reduced default card padding from `20px` to `16px` in shared content sections.
- Tightened form field gaps to `6px`.
- Reduced quote builder toolbar and step padding to align with the global rhythm.

## Forms Refined

- New Quote customer fields now use normal label capitalization, medium label weight, tighter field spacing, and 38px inputs.
- Pricing/configuration fields now use normal label capitalization and compact input padding.
- Catalog filters and shared inputs use the same 38px control rhythm.
- Error, disabled, focus, and validation states are preserved.
- No fields were removed, hidden, or regrouped in this phase to avoid changing form behavior.

## Tables Refined

- Shared data tables now use smaller row padding, normal-case headers, lighter header weight, fewer heavy borders, and tabular numerals.
- Amounts, totals, metrics, quote numbers, and time-like values use tabular numerals where styled.
- Status badges remain compact and action columns remain right-aligned.
- Mobile behavior remains unchanged: Quotes and Clients continue to use mobile card lists, and Dashboard Recent Quotes continues to switch away from the table on small screens.

## Validation Notes

- Phase2 config validation: OK.
- PowerShell healthcheck: OK.
- PowerShell QA checklist: OK.
- Static typography/form/table inspection: OK for final type scale, 38px shared controls, normal-case shared form labels, normal-case data table headers, compact table padding, quote builder labels, pricing config labels, and tabular numerals.
- JS tests, lint, type checking, and build were not executed in this phase because `node`, `npm`, `deno`, and `bun` are not available in PATH, and no bundled workspace runtime is configured for this desktop session.

## Dashboard Operational Redesign

Date: 2026-07-15

## Dashboard Surface And State Refinement

Date: 2026-07-15

## Scope Completed

Refined only the Dashboard visual surfaces and explicit data states.

No business logic, quote calculations, persistence, PDF/print behavior, routes, services, or quote builder flow were changed.

## Surface Changes

- Removed Dashboard-specific card shadows.
- Removed most outer borders from Dashboard modules.
- Kept internal dividers where they clarify rows, metrics, and table structure.
- Removed the nested bordered table surface from Recent Quotes.
- Kept one page background, simple module surfaces, and internal row/table divisions.

## State Coverage

- Loading: existing Dashboard loading state preserved.
- Error: existing Dashboard error state preserved.
- Empty: Needs Attention, Today's Appointments, and Recent Quotes use explicit empty states.
- Partial data: Dashboard now shows a subtle partial-data message when saved quote activity exists but appointment data is not connected.

## Validation Notes

- Phase2 config validation: OK.
- PowerShell healthcheck: OK.
- PowerShell QA checklist: OK.
- Dashboard state DOM check: OK for loading, error, partial data, Needs Attention, Today's Appointments, and Recent Quotes.
- Removed module check: OK, Quick Quote and Tools are absent from Dashboard markup.
- Partial data wiring check: OK, saved quote data can surface a partial-data message when appointment data is not connected.
- Inline JavaScript parse check through internal Node runtime: OK.
- JS unit tests through the available internal Node runtime: OK.
- Browser in-app validation on `file://`: blocked by Browser URL policy for local files.
- System `node` command: unavailable in PATH, so direct CLI test invocation was not available.
- Formal lint/typecheck/build: not available; this repository currently has no npm lint, TypeScript, or build pipeline.

## Scope Completed

Redesigned the Dashboard only.

No sidebar, topbar, routes, quote calculations, quote persistence, services, catalog data, PDF/print behavior, or search logic were intentionally changed in this phase.

## Dashboard Content Removed

- Removed the large Quick Quote form and decorative trailer illustration from the Dashboard.
- Removed the standalone Recent Clients module.
- Removed the Dashboard Tools icon grid.
- Removed the wide Quotes Pipeline table from the Dashboard.
- Removed permanent demo-oriented Dashboard copy from the header and subtitle.

## Content Preserved Elsewhere

- Quote creation remains available through the global topbar `New Quote` action and the full Quote Builder.
- Clients remain available through the Clients route.
- Tools remain available through the Tools route.
- Full quote filtering and detailed pipeline work remain available through the Quotes route.

## Final Dashboard Structure

- Header: `Dashboard` with a short operational subtitle.
- Compact metrics: New Leads, Quotes Sent, Pipeline Value, Closed Won.
- Needs Attention: quote follow-ups derived from saved quote records.
- Today's Appointments: simplified section with an empty state until appointment persistence exists.
- Recent Quotes: compact quote activity table/cards derived from saved quotes.

## Data Behavior

- Needs Attention uses saved quote data when available.
- Recent Quotes uses saved quote data when available.
- Appointment examples are no longer shown as real Dashboard content because no appointment persistence is connected.
- When no real records exist, Dashboard sections show empty states instead of invented operational data.

## Files Modified

- `www/index.html`.
- `MIGRATION_NOTES.md`.

## Validation Notes

- Phase2 config validation: OK.
- PowerShell healthcheck: OK.
- PowerShell QA checklist: OK.
- Dashboard DOM check: OK, Needs Attention and Recent Quotes are present.
- Removed module check: OK, Dashboard no longer contains Quick Quote, Tools grid, Recent Clients, or the old Quotes Pipeline title.
- Dashboard `New Quote` duplicate check: OK, Dashboard no longer renders its own `New Quote`; the topbar remains the primary action.
- Inline JavaScript parse check through internal Node runtime: OK.
- JS unit tests through the available internal Node runtime: OK.
- Browser in-app validation on `file://`: blocked by Browser URL policy for local files.
- System `node` command: unavailable in PATH, so direct CLI test invocation was not available.
- Formal lint/typecheck/build: not available; this repository currently has no npm lint, TypeScript, or build pipeline.

## Topbar Simplification

Date: 2026-07-15

## Scope Completed

Simplified the application topbar only.

No routes, dashboard layout, quote calculations, quote persistence, services, catalog data, PDF/print behavior, or search logic were intentionally changed in this phase.

## Topbar Content Removed From The Visible Bar

- Removed the prominent Miami location pill from the topbar.
- Removed the permanent version badge from the topbar.
- Removed the visible full role line from the user trigger.
- Reduced the visual weight of icon controls by removing unnecessary persistent borders.

## Content Moved

- Miami context moved into the user menu as secondary profile/context text.
- Version moved into the user menu footer metadata.
- Full role text moved into the user menu.

## Final Topbar Structure

- Responsive navigation menu button.
- Compact readonly search input with shortened placeholder.
- Primary `New Quote` action.
- Notifications icon with count.
- Single theme switch.
- Compact user avatar/name menu.

## Primary Action

`New Quote` is now the global primary action in the topbar.

Other visible `New Quote` entry points were converted to secondary/outline styles where they appear with the topbar, so they remain available without competing as primary actions.

## Responsive Behavior

- Desktop: compact search, primary `New Quote`, notifications, theme switch, and compact profile menu remain visible.
- Tablet: search can shrink, profile copy hides through the existing breakpoint behavior, and the drawer menu remains the single navigation control.
- Mobile: search can move to a second row or hide at the smallest breakpoint; notifications, theme, profile, and `New Quote` remain accessible.

## Validation Notes

- Phase2 config validation: OK.
- PowerShell healthcheck: OK.
- PowerShell QA checklist: OK.
- Topbar DOM check: OK, responsive menu button, search, primary `New Quote`, notifications, theme switch, and user menu are present.
- Visible topbar location pill: removed.
- Visible topbar version badge: removed.
- Primary `New Quote` check: OK, only the topbar keeps `New Quote` as a primary action.
- User menu relocation check: OK, Miami context and version metadata live inside the user menu.
- Inline JavaScript parse check through internal Node runtime: OK.
- JS unit tests through the available internal Node runtime: OK.
- Browser in-app validation on `file://`: blocked by Browser URL policy for local files.
- Local server browser validation: not completed because the project server did not respond on `localhost:8090` in this environment.
- System `node` command: unavailable in PATH, so direct CLI test invocation was not available.
- Formal lint/typecheck/build: not available; this repository currently has no npm lint, TypeScript, or build pipeline.

## Sidebar Simplification

Date: 2026-07-15

## Scope Completed

Simplified the application sidebar only.

No topbar, dashboard content, quote calculations, quote persistence, services, catalog data, PDF/print behavior, or route definitions were intentionally changed in this phase.

## Sidebar Content Removed

- Removed the embedded quote setup section from the sidebar.
- Removed the sidebar trailer size selector.
- Removed customer information fields from the sidebar.
- Removed seller name and quote number fields from the sidebar.
- Removed the large Miami location action from the sidebar.
- Removed branch information accordions from the sidebar surface.
- Removed official website, inspection info, location, and configuration panel action buttons from the sidebar.
- Removed the duplicate sidebar `New Quote` action so the page/header actions remain the current primary quote entry points.

## Content Preserved Elsewhere

- Customer, concept, seller, and quote number fields remain in the Quote Builder customer/concept flow with the same element IDs.
- Trailer selection remains in the Quote Builder trailer step through the existing template grid.
- Pricing configuration remains in the existing quote pricing/settings surfaces.
- Branch website, inspection, location, and settings actions remain available through their existing non-sidebar flows.

## Final Sidebar Navigation

- Workspace: Dashboard, Leads, Quotes, Clients, Appointments.
- Operations: Inventory, Catalog, Tools.
- System: Settings.

## Behavior

- Desktop: sidebar remains expanded by default and uses the existing single sidebar collapse control.
- Collapsed desktop: logo and route icons remain visible; text labels, section labels, and profile copy are hidden.
- Tablet/mobile at `860px` and below: sidebar remains a drawer controlled by the existing topbar menu button.
- Mobile drawer contains navigation only and closes after route navigation through the existing navigation sync behavior.

## Technical Notes

- Sidebar markup is now navigation-first and no longer hosts quote form controls.
- Legacy sidebar size-dropdown helpers and removed branch-action button handlers were deleted after their sidebar markup was removed.
- The customer field container was moved into the Quote Builder customer mount so existing validation and save payload IDs continue to work.
- Topbar profile/theme/version controls were not changed in this phase by request.

## Recommended Next Decision

The final primary `New Quote` location should be the page/header action, not the sidebar. The sidebar should remain route navigation only.

## Files Modified

- `www/index.html`.
- `MIGRATION_NOTES.md`.

## Validation Notes

- Phase2 config validation: OK.
- PowerShell healthcheck: OK.
- PowerShell QA checklist: OK.
- Sidebar DOM check: OK, 9 navigation routes and 0 sidebar inputs/selects/textareas.
- Route presence check: OK for Dashboard, Leads, Quotes, Clients, Appointments, Inventory, Catalog, Tools, and Settings.
- Quote field preservation check: OK, customer/seller/quote fields still exist outside the sidebar.
- Desktop collapsed-state static check: OK, text labels hide while logo/icons remain available.
- Mobile/drawer code path check: OK, existing drawer controls and route-close behavior remain unchanged.
- JS unit tests through the available internal Node runtime: OK.
- Browser in-app validation: blocked by Browser URL policy for local `file://` pages in this environment.
- System `node` command: unavailable in PATH, so direct CLI test invocation was not available.
- Formal lint/typecheck/build: not available; this repository currently has no npm lint, TypeScript, or build pipeline.

## Navigation Control Unification

Date: 2026-07-15

## Scope Completed

Unified the sidebar/drawer controls only.

No routes, page content, business logic, quote calculations, quote persistence, catalog data, PDF/print behavior, theme tokens, or unrelated motion behavior were changed in this phase.

## Behavior Found Before Change

- The topbar menu button (`.app-menu-toggle`) called `toggleSidebar()`.
- On desktop, that topbar button collapsed the sidebar.
- On mobile, that same topbar button opened the drawer.
- The sidebar header button (`.sidebar-collapse-btn`) called `toggleSidebarCollapse()`, which delegated to the same sidebar toggle behavior on desktop.
- Desktop therefore showed two visible controls that could collapse the same sidebar.
- Mobile could show the sidebar collapse button inside the drawer even though it was not the intended mobile control.

## Control Conserved

- Desktop: kept `.sidebar-collapse-btn` in the sidebar header for collapse/expand.
- Mobile/tablet drawer: kept `.app-menu-toggle` in the topbar as the drawer open/close control.

## Control Removed Or Hidden

- The topbar menu button is hidden on desktop so it no longer duplicates the desktop sidebar collapse control.
- The sidebar collapse button is hidden at the drawer breakpoint so it no longer appears inside the mobile drawer.
- The unused `toggleSidebar()` wrapper was removed after the topbar button was changed to call `toggleMobileDrawer()`.

## Navigation State

- `body.sidebar-collapsed` remains the desktop collapsed-sidebar state.
- `body.sidebar-open` remains the mobile drawer-open state.
- `toggleSidebarCollapse()` now handles desktop collapse only.
- `toggleMobileDrawer()` now handles mobile drawer open/close only.
- `syncNavigationControls()` synchronizes icon, label, `aria-expanded`, `aria-hidden`, and `inert` state across breakpoints.

## Accessibility Improvements

- Mobile drawer button changes accessible name between open and close.
- Mobile drawer button changes icon from menu to close while open.
- Drawer state updates `aria-expanded`.
- Closed mobile drawer is marked `aria-hidden` and `inert`.
- Escape closes the drawer.
- Overlay click closes the drawer.
- Route navigation closes the drawer on mobile.
- Focus returns to the opener when the drawer is closed directly.

## Breakpoint Behavior

- Desktop above `860px`: sidebar collapse control only.
- Tablet/mobile at `860px` and below: topbar drawer control only.
- Resize from mobile to desktop closes any open drawer and restores desktop navigation state without stealing focus.

## Files Modified

- `www/index.html`.
- `README.md`.
- `MIGRATION_NOTES.md`.

## Validation Notes

- Inline script parsing: OK.
- Browser validation with Edge headless: OK.
- Desktop expanded/collapsed sidebar: OK.
- Desktop topbar menu duplicate hidden: OK.
- Mobile drawer open/close button: OK.
- Mobile drawer overlay close: OK.
- Mobile Escape close: OK.
- Mobile route navigation close: OK.
- Focus restoration after drawer close: OK.
- Closed drawer keyboard isolation with `inert`: OK.
- Light and dark mode smoke checks: OK.
- Reduced motion smoke check: OK.
- No horizontal overflow detected in validation viewports.
- JS unit tests: OK.
- PowerShell health/config/QA checks: OK.

## Motion And Loading States System

Date: 2026-07-14

## Scope Completed

Implemented the interface motion system only.

No business logic, quote calculations, quote persistence, catalog data, PDF/print behavior, or sidebar duplicate-button behavior was changed in this phase.

## Technical Decisions

- Reused the existing static HTML/CSS/JS architecture.
- No motion dependency was added.
- Motion tokens now live alongside the global `--ds-*` design tokens in `www/index.html`.
- View transitions are triggered from `setAppView()` by briefly applying `is-view-transitioning` to `#mainContent`.
- Existing loading states, button loading styles, skeletons, modal overlays, drawer transitions, and spinners were reused.
- Motion is disabled for users with `prefers-reduced-motion: reduce`.

## Motion Tokens Added

- `--motion-fast`.
- `--motion-normal`.
- `--motion-slow`.
- `--motion-ease`.
- `--motion-ease-in`.
- `--motion-ease-out`.
- `--motion-shift`.
- `--motion-hover-scale`.
- `--motion-press-scale`.
- `--motion-initial-opacity`.

## Components Covered

- App view transitions.
- Dashboard, catalog, records, placeholder, component library, and quote shell entry states.
- Cards and panels.
- Metric cards.
- Quote template cards.
- Tool tiles.
- Table rows and record cards.
- Appointment/client rows.
- Dropdowns and modal surfaces.
- Existing loading, error, empty, skeleton, and spinner states.
- Button press and hover feedback.

## Validation Notes

- Inline script parsing: OK.
- Browser motion validation with Edge headless: OK.
- Navigation transition class applies during route/view changes and clears after completion: OK.
- Quotes and clients views remain visible after transitions: OK.
- No horizontal overflow detected in validation viewport.
- `prefers-reduced-motion: reduce` disables view animation: OK.
- Page errors during browser validation: none detected.
- JS unit tests: OK.
- PowerShell health/config/QA checks: OK.

## Light / Dark Theme System

Date: 2026-07-14

## Scope Completed

Implemented the global light/dark mode system only.

No quote calculations, persistence, catalog data, PDF/print behavior, advanced animations, loading-state redesign, or sidebar button consolidation were changed in this phase.

## Technical Decisions

- Theme state is centralized on the root element with `html[data-theme="light"]` and `html[data-theme="dark"]`.
- A small early script in `www/index.html` reads the saved preference before CSS rendering to reduce incorrect-theme flash.
- The app detects `prefers-color-scheme` when no saved user preference exists.
- User preference is persisted with `miami-trailer-quote-theme-v2`.
- The previous `miami-trailer-quote-theme` key is read and also updated for compatibility.
- Legacy `body.light-mode` is still synchronized in light mode so inherited quote-builder styles continue to work.
- The topbar now contains the single visible theme toggle.
- The previous theme menu item inside the user dropdown was removed to avoid duplicate controls.

## Theme Tokens Added

- Page background.
- Secondary background.
- Surface.
- Elevated surface.
- Muted surface.
- Sidebar background.
- Topbar background.
- Primary, secondary, muted, and disabled text.
- Border and divider.
- Input background and input border.
- Hover and active states.
- Focus ring.
- Table header and row hover.
- Modal overlay.
- Success, warning, error, and info states.
- Primary and secondary action colors and text colors.

## Validation Notes

- Inline script parsing: OK.
- Theme browser validation with Edge headless: OK.
- Initial system dark preference: OK.
- Manual toggle to light: OK.
- Preference persistence after reload: OK.
- Manual toggle back to dark: OK.
- Single visible theme control: OK.
- User dropdown duplicate theme item: removed.
- Horizontal overflow during validation viewport: none detected.
- Page errors during browser validation: none detected.
- External Google font request can be blocked in the sandboxed validation environment; local UI still renders with fallbacks.

## Final Visual Audit Before PDF Stage

Date: 2026-07-12

## Scope Completed

Completed the final visual audit before resuming PDF work.

No PDF, print-template, business-logic, persistence, catalog-price, route, or calculation changes were intentionally made.

## Areas Reviewed

- Color consistency.
- Typography.
- Spacing.
- Shadows.
- Borders.
- Border radius.
- Buttons.
- Forms.
- Tables.
- Badges.
- Icons.
- Hover states.
- Focus states.
- Loading states.
- Empty states.
- Error states.
- Responsive behavior.
- Accessibility.
- Provisional text.
- Provisional images.
- Visible references to previous company/dealership wording.

## Cleanup Completed

- Replaced visible inherited "sucursal"/"dealership" wording in older launcher/finder surfaces with neutral Miami/location wording.
- Updated the quote-number placeholder from the old generic `Q-2025-001` format to the current `MIA-2026-0001` format.
- Confirmed `www/dealerships_v4_1.html` is still referenced by the Inspection Info action, so it was not removed.
- Confirmed `logo-placeholder.svg` is still referenced by app branding and company config, so it was not removed.
- Confirmed Google font families are still used by current and inherited UI pieces, so no font import was removed.
- Confirmed legacy CSS and internal dealership/branch function names are still tied to inherited quote-engine/data compatibility, so they were not removed during this visual-only pass.

## Final Design System State

- Global tokens live in `www/index.html` under `--ds-*`.
- Legacy variables remain mapped to tokens where possible to avoid breaking inherited quote controls.
- Primary palette remains Deep Navy, Teal, Coral, Seafoam, Sand, Sky, and White.
- Headings use Sora; body/forms/tables use Inter; technical/numeric values use Roboto Mono.
- Main visual components are AppShell, Sidebar, Topbar, PageHeader, ContentCard, MetricCard, buttons, form controls, badges/status badges, record tables/cards, empty/loading/error states, modals, and responsive secondary-page cards.

## Breakpoints

- Desktop: above `1180px`.
- Laptop/tablet: `1180px` and below.
- Drawer/sidebar: `860px` and below.
- Mobile cards/table replacement: `560px` and below.
- Narrow topbar: `430px` and below.

## How To Change Branding

- Company text, logo path, website, maps URL, timezone, and company color defaults live in `www/data/company-config.js`.
- Logo should be replaced by adding an approved asset under `www/` and updating `companyConfig.logo`.
- Interface colors should be changed through the `--ds-*` tokens first.
- The dashboard quick quote trailer image is currently CSS-built/provisional; replace only after a final approved image exists.

## Problems Remaining / Known Limitations

- `www/index.html` remains large and still contains inherited UI modules. Removing those safely should be a separate architecture cleanup after PDF work.
- `www/data/catalog-data.js` still contains multi-branch legacy pricing maps even though Miami is the active branch.
- Internal function and constant names still mention dealership/branch compatibility. They are not visual and were preserved to avoid quote-engine risk.
- Inspection Info uses `www/dealerships_v4_1.html`, currently a Miami placeholder rather than final compliance content.
- Formal npm lint/typecheck/build commands are not available because the project is still a static app without `package.json`.

## Validation Notes

- Final route audit passed for Dashboard, Quote builder, Quotes, Clients, Leads, Appointments, Inventory, Tools, Catalog, and Settings.
- Viewports checked: 1440, 1280, 1024, 768, 430, and 390 px.
- No horizontal overflow, unnamed visible buttons, unnamed visible inputs, or page JavaScript errors were detected in the final browser audit.
- Creation, saving, quote list/detail, edit route opening, and clients list were validated through the browser.
- Configuration modal, palette modal, and mobile drawer Escape handling passed.

## Responsive, Accessibility, And Visual Consistency Review

Date: 2026-07-12

## Scope Completed

Reviewed and adjusted only responsive behavior, accessibility affordances, and visual consistency across the existing interface.

No new business functionality, services, persistence, routes, calculations, catalog data, pricing, or PDF/print behavior were intentionally added or changed.

## Viewports Reviewed

- 1440 px.
- 1280 px.
- 1024 px.
- 768 px.
- 430 px.
- 390 px.

## Problems Corrected

- Prevented the notification icon button from shrinking in medium layouts.
- Increased mobile navigation and compact action hit targets.
- Hid the visual-only global search on very narrow mobile widths to keep the topbar from becoming crowded.
- Added mobile-safe max heights and internal scrolling for configuration and palette modals.
- Added semantic dialog attributes to the configuration and palette modals.
- Added Escape handling for the palette modal and configuration modal.
- Added focus capture, initial focus, focus restoration, and Tab focus trapping for modals and the mobile sidebar drawer.
- Added accessible labels for catalog, quote, and customer filters.
- Associated labels with customer quote fields and configuration controls.
- Added accessible names for palette color pickers and catalog modal search.
- Preserved visible focus styling through the existing global focus ring.

## Problems Remaining / Known Limitations

- The project still uses a single large `index.html`; a deeper accessibility audit would be easier after further component extraction.
- Some legacy controls from older quote modals remain visually compact by design, but primary mobile controls now meet the reviewed touch target threshold.
- Full automated WCAG contrast tooling is not configured in this repository; contrast was reviewed through the current token palette and browser checks.
- Browser validation used local Microsoft Edge because the bundled Playwright browser binary is not installed in this environment.

## Validation Notes

- No horizontal overflow was detected in the reviewed viewports.
- Topbar height remained stable on desktop/tablet/mobile checks.
- Configuration modal, palette modal, and sidebar drawer all close with Escape.
- Modal and drawer focus handling was validated in browser.
- Inline JavaScript syntax check passed after this phase.

## Secondary Pages Visual Alignment Stage

Date: 2026-07-12

## Scope Completed

Adapted only the existing/planned secondary app sections:

- Leads.
- Appointments.
- Inventory.
- Tools.
- Catalog.
- Settings.

No business calculations, quote persistence, customer persistence, catalog data, prices, PDF/print templates, or route structure were intentionally changed.

## Pages Adapted

- Leads now uses the shared AppShell route with a PageHeader, ContentCards, counts from existing quote/client services, and a professional empty state. It is clearly marked as not connected to a lead persistence module.
- Appointments now uses the shared visual system and states that no calendar/appointment persistence is connected. Demo dashboard appointments are not presented as real records.
- Inventory now uses shared cards and catalog-derived counts for trailer sizes, equipment, and additional features. It is clearly labeled as catalog visibility, not live stock tracking.
- Tools now uses a shared content surface listing connected/planned utilities from the existing dashboard tool metadata.
- Catalog now uses PageHeader and ContentCard surfaces while preserving trailer sizes, business concepts, equipment, categories, and additional features from `catalogService`.
- Settings now presents Company, Miami branch, quote defaults, tax, down payment, terms, branding, and configuration actions without changing current values.

## Provisional Pages

- Leads: visual shell only; no lead model or persistence connected.
- Appointments: visual shell only; no calendar persistence connected.
- Inventory: visual shell only; no stock quantities, reservations, or availability logic connected.
- Tools: mixed hub; available tools route to existing sections and planned tools are disabled.

## Functions Preserved

- Existing Settings actions still call `openModal()` and `openPaletteModal()`.
- Existing Catalog rendering still calls `renderCatalogView()` and reads through `catalogService`.
- Existing quote/customer services remain the source for counts and current records.
- Existing AppShell navigation remains the only navigation path.

## Visual Decisions

- Reused `page-header`, `content-card`, `button`, `badge`, `status-badge`, `empty-state`, and shared form/control styles.
- Added small secondary-page composition utilities:
  - `.secondary-grid`
  - `.secondary-section`
  - `.secondary-list`
  - `.secondary-item`
  - `.secondary-stat`
  - `.settings-grid`
  - `.settings-row`
- Kept placeholders explicit and avoided fake operational data.
- Avoided adding routes, dependencies, services, or new persistence.

## Files Modified

- `www/index.html`
- `MIGRATION_NOTES.md`

## Validation Notes

- Secondary routes were checked on desktop, tablet, and mobile viewports.
- Leads, Appointments, Inventory, Tools, Catalog, and Settings rendered with headers, content surfaces, and no horizontal overflow.
- Settings configuration and branding modals opened successfully from the new Settings surface.
- Inline JavaScript syntax check passed after this phase.

## Quotes And Clients Records Redesign Stage

Date: 2026-07-12

## Scope Completed

Redesigned only the saved quote and customer record surfaces:

- Quotes list.
- Quote detail panel.
- Clients list.
- Client detail panel.

No quote calculations, catalog prices, customer/quote persistence, services, PDF/print templates, appointments, inventory, tools, or settings were intentionally changed.

## Quotes Implemented

- Compact desktop table with:
  - Quote number.
  - Customer.
  - Business.
  - Trailer.
  - Date.
  - Status.
  - Total.
  - Updated.
  - Actions.
- Existing quote filters were preserved and surfaced in the redesigned toolbar:
  - Search query.
  - Status.
  - Customer.
  - Date from.
  - Date to.
  - Sort order.
- Existing actions remain connected to the current quote service and flow:
  - Open.
  - Edit.
  - Duplicate.
  - Status.
  - Delete with the existing confirmation path.
- Quote detail now renders as an inline record panel with:
  - Quote number and status.
  - Customer contact data.
  - Trailer/configuration summary.
  - Equipment preview.
  - Fees preview.
  - Calculation breakdown from stored calculation data.
  - Main actions.

## Clients Implemented

- Compact desktop table with:
  - Name.
  - Business.
  - Email.
  - Phone.
  - City.
  - Number of quotes.
  - Total quoted value.
  - Last activity.
  - Actions.
- Customer search continues to use the existing `customerService.list()` query behavior.
- Client detail now renders as an inline record panel with:
  - Contact information.
  - Location information.
  - Quote activity summary.
  - Linked quote preview.
  - New quote and close actions.

## Responsive Behavior

- Desktop uses compact tables inside bordered, white record surfaces.
- Tablet keeps the same structure with controlled table overflow.
- Mobile hides the wide record tables and renders quote/client cards with essential fields and reachable actions.
- Record detail panels collapse to a single-column layout on smaller screens.
- No horizontal scrolling is required on mobile to complete primary record actions.

## Visual Decisions

- Reused the global design tokens for surfaces, borders, radius, shadows, typography, status badges, and button states.
- Added record-specific utility classes only for list/detail composition.
- Kept detail panels inline instead of adding routes or modals, avoiding changes to routing or persistence.
- Empty, loading, and error states are rendered for both table and mobile-card views.

## Files Modified

- `www/index.html`
- `MIGRATION_NOTES.md`

## Validation Notes

- Inline JavaScript syntax check passed.
- Quotes and Clients responsive card views were checked on mobile viewport without horizontal overflow.
- Quote and client detail panels were checked through the existing app navigation.
- Existing quote/customer service tests were run after this phase; see the final task summary for command results.

## Quote Creation And Editing Flow Redesign Stage

Date: 2026-07-12

## Scope Completed

Redesigned only the quote creation and editing screen/flow into a progressive quote builder.

No quote calculation formulas, catalog prices, catalog data, PDF/print behavior, quote routes, or quote service API names were intentionally changed.

## Current Flow Audit

- Form state remains in the existing DOM inputs and runtime variables: `activeBranch`, `activeTplIdx`, `activeQuoteMode`, `liveItems`, `liveFees`, `currentEditingQuoteId`, and `quoteDirty`.
- Customer and quote records remain saved through `quoteService` and `customerService`.
- Totals continue to come from `quoteCalculationEngine.calculateQuote()` through `calcTotals()`.
- Draft/send validation remains delegated to `quoteService.save()`.
- Existing item controls remain connected: item quantity, enable/disable, change item, change size, extra slot picker, manual add item, delete extra item, reset template, reset slots, floor plan, copy, print/PDF.
- The quote summary now reads from `window.currentQuoteCalculation` and does not perform independent business calculations.

## Flow Implemented

- Stepper steps:
  - Customer
  - Trailer
  - Concept
  - Equipment
  - Additional Features
  - Pricing
  - Review
- Desktop layout: main form area plus sticky quote summary.
- Tablet layout: single main column with responsive summary behavior.
- Mobile layout: one column, compact stepper, collapsible summary, sticky action bar, no horizontal overflow in validation.
- Navigation actions: Back, Continue, Save Draft, Review Quote, Mark Sent, Cancel / Exit.
- Unsaved exit guard: Cancel / Exit confirms before leaving if `quoteDirty` is true.
- Trailer guard: prevents continuing past Trailer without a selected loaded template.

## Components Modified Or Reused

- Reused existing `quote-shell`, `quote-stage-tabs`, `quote-summary-panel`, `quoteArea`, customer fields, pricing fields, item rows, fees, totals, and existing modal/item pickers.
- Added quote flow composition classes:
  - `.quote-flow-toolbar`
  - `.quote-step-panel`
  - `.quote-section-head`
  - `.quote-field-grid`
  - `.quote-template-grid`
  - `.quote-equipment-toolbar`
  - `.quote-feature-summary`
  - `.quote-review-grid`
  - `.quote-step-message`
- Added quote flow helpers:
  - `setQuoteStep()`
  - `navigateQuoteStep()`
  - `mountQuoteBuilderFields()`
  - `syncQuoteSummaryResponsive()`
  - `renderQuoteTemplateGrid()`
  - `applyQuoteItemFilter()`
  - `renderQuoteConceptRecommendations()`
  - `renderQuoteFeatureSummary()`
  - `renderQuoteReview()`
  - `exitQuoteBuilder()`

## Logic Preserved

- `calcTotals()` remains the only path that calls `quoteCalculationEngine.calculateQuote()` for the UI.
- Existing `renderItems()`, `renderFees()`, `buildItemRowHTML()`, `addItemToQuote()`, `deleteExtra()`, slot picker, swap logic, size swap logic, and branch rules are preserved.
- Existing `quoteService.save()`, `quoteService.list()`, `quoteService.getById()`, and `quoteService.duplicate()` remain the persistence surface.
- Existing required-field behavior for draft vs sent remains in `customer-quote-service.js`.

## Bugs Found And Fixed

- Editing saved quotes after reload could lose line items because `_runtime` is not preserved by the normalized quote service object. Fixed by reconstructing `liveItems` and `liveFees` from persisted `equipment` and `fees` when `_runtime` is unavailable.
- Pricing settings were not restored during edit after reload. Fixed by saving tax, finance fee, discount, and down payment configuration in the existing persisted `taxes` object and restoring those fields in `editSavedQuote()`.
- A new review renderer referenced `currentTrailerFt()` too early during startup. Fixed by using the existing `getCurrentTrailerFt()` helper available in the main script.
- Native `alert()` after draft save interrupted the progressive flow and browser validation. Replaced with an inline quote-step message.
- Pricing controls only updated reliably on change/blur. Added live `input` listeners that still call the existing `applyConfig()` and `calcTotals()` path.

## Validation Results

- Browser flow: create new quote, complete steps, return/continue through stepper, select trailer, enter customer/concept, add item, delete item, apply tax/discount, review, save draft, reload, and edit saved quote: passed.
- Browser edit validation: saved quote restores customer, concept, item rows, pricing fields, tax, discount, and total after reload.
- Browser responsive validation: desktop 1440px, tablet 900px, and mobile 390px showed no horizontal overflow.
- Browser duplicate availability: Duplicate action remains present in Quotes view.
- Browser console: no errors in final pricing/edit validations.
- PowerShell validation: `Validate-Phase2Config.ps1` passed.
- PowerShell validation: `HealthCheck.ps1` passed.
- PowerShell validation: `QA-Checklist.ps1` passed.
- JS tests: `quote-calculation-engine.tests.js` and `customer-quote-service.tests.js` completed without thrown assertions through the internal Node runtime.
- Syntax check: inline scripts in `www/index.html` parsed successfully through `vm.Script`.
- Formal lint/typecheck/build: not available because this static app has no `package.json`, no `tsconfig.json`, and no `node`/`npm` on PATH.

## Dashboard Redesign Stage

Date: 2026-07-12

## Scope Completed

Redesigned only the Dashboard view using the existing design system, AppShell, and internal visual components.

No quote calculation logic, pricing, persistence, PDF/print behavior, route structure, catalog data, or full quote-builder screen was intentionally changed.

## Sections Implemented

- Main metrics: New Leads, Quotes Sent, Revenue, and Closed Won.
- Quick Quote: provisional trailer visual, trailer selector, concept selector, financing, delivery ZIP, More options link, and Review Quote action connected to the existing quote flow.
- Today's Appointments: compact appointment rows with time, client, description, and type.
- Recent Clients: avatar initials, client/city metadata, recent quote reference, status badge, and client navigation action.
- Tools: visual shortcuts to existing or planned operational sections with planned-state styling.
- Quotes Pipeline: compact responsive table on desktop/tablet and card list on mobile.

## Data Sources

- Saved quotes: read through the existing `quoteService.list({ sortBy: 'dateDesc' })`.
- Saved customers: read through the existing `customerService.list({})`.
- Trailer models: read from the existing `branchTemplates[COMPANY_BRANCH_CODE]`.
- Concepts: read from the existing `conceptService.list({})` when available.
- Demo dashboard data: centralized in `DASHBOARD_DEMO_DATA` and used only when local quote/customer records do not provide enough dashboard content.

## Provisional Data

- Appointment rows remain demo/provisional because no appointment persistence is connected yet.
- Some tool shortcuts point to existing placeholder/planned sections instead of invented functionality.
- Dashboard development states are available through URL query values:
  - `?dev=dashboard-empty`
  - `?dev=dashboard-error`

## Components And Patterns Used

- Reused `PageHeader`, `ContentCard`, buttons, form controls, status badges, avatars, empty/loading/error states, and data-table styling from the internal component library.
- Added dashboard-specific composition classes for metrics, quick quote, appointment rows, client rows, tool tiles, and pipeline mobile cards.

## Files Modified

- `www/index.html`
- `MIGRATION_NOTES.md`

## Technical Decisions

- Kept dashboard data assembly in small helper functions instead of embedding demo data inside the markup.
- Kept Quick Quote as an entry point into the existing quote builder and avoided duplicating the quote engine.
- Preserved placeholder routes for planned sections and used visual planned-state styling for tools that do not have full functionality yet.
- Added empty and error rendering paths for safer validation without changing stored data.
- Used responsive CSS to switch the pipeline from table to compact cards on mobile and avoid horizontal scrolling.
- Added small compatibility wrappers `renderBranchInfo()` and `renderAll()` because the existing external configuration loader referenced them during app startup.

## Validation Results

- Browser validation: dashboard with demo data passed on desktop 1440px, tablet 900px, and mobile 390px.
- Browser validation: `?dev=dashboard-empty` rendered empty states for appointments, clients, and pipeline.
- Browser validation: `?dev=dashboard-error` rendered the dashboard error state.
- Browser validation: `Review Quote` opened the existing quote builder and populated the existing food concept and ZIP fields without duplicating quote logic.
- Browser validation: no horizontal overflow detected in desktop, tablet, mobile, empty, or error states.
- Browser validation: console errors after compatibility wrappers: none.
- PowerShell validation: `Validate-Phase2Config.ps1` passed.
- PowerShell validation: `HealthCheck.ps1` passed.
- PowerShell validation: `QA-Checklist.ps1` passed.
- JS tests: `quote-calculation-engine.tests.js` and `customer-quote-service.tests.js` completed without thrown assertions through the internal Node runtime.
- Syntax check: inline scripts in `www/index.html` and service files parsed successfully through `vm.Script`.
- Formal lint/typecheck/build: not available because this static app has no `package.json`, no `tsconfig.json`, and no `node`/`npm` on PATH.

## Internal Component Library Stage

Date: 2026-07-12

## Scope Completed

Implemented only the internal visual component library foundation for future dashboard and page work.

No dashboard redesign, quote-screen redesign, business logic, quote calculations, persistence, catalog data, PDF/print behavior, or routing data was intentionally changed.

## Components Created Or Consolidated

- PageHeader: `.page-header`, `.page-header__eyebrow`, `.page-header__title`, `.page-header__description`, `.page-header__actions`.
- ContentCard: `.content-card`, `.content-card--flush`, `.content-card__header`, `.content-card__title`.
- MetricCard: consolidated existing `.metric-card` with reusable subparts.
- Button: `.button` plus variants:
  - `.button--primary`
  - `.button--secondary`
  - `.button--outline`
  - `.button--ghost`
  - `.button--destructive`
  - `.is-loading`
- IconButton: `.icon-button`.
- Input/SearchInput/Select/Textarea:
  - `.form-field`
  - `.form-label`
  - `.form-control`
  - `.search-input`
  - `.select-control`
  - `.textarea-control`
- Badge and StatusBadge:
  - `.badge`
  - `.status-badge`
  - `.status-badge--draft`
  - `.status-badge--sent`
  - `.status-badge--viewed`
  - `.status-badge--proposal`
  - `.status-badge--negotiation`
  - `.status-badge--qualified`
  - `.status-badge--approved`
  - `.status-badge--won`
  - `.status-badge--rejected`
  - `.status-badge--expired`
- Avatar: `.avatar`.
- DropdownMenu: `.dropdown-menu`, aligned with existing user menu styling.
- Tabs: `.tabs`, `.tab`, consolidated with existing quote stage tabs.
- DataTable: `.data-table-wrap`, `.data-table`.
- EmptyState: `.empty-state`.
- LoadingState: `.loading-state`.
- ErrorState: `.error-state`.
- Alert:
  - `.alert`
  - `.alert--info`
  - `.alert--success`
  - `.alert--warning`
  - `.alert--error`
- Modal surface: `.modal-surface`, reusing existing modal structure.
- ConfirmationDialog: `.confirmation-dialog` as a constrained modal variant.
- Skeleton:
  - `.skeleton`
  - `.skeleton--text`
  - `.skeleton--title`
  - `.skeleton--circle`
- ProgressBar:
  - `.progress-bar`
  - `.progress-bar__value`

## Components Modified

- Existing `.btn`, `.ui-btn`, `.mini-btn`, `.metric-card`, `.panel-card`, `.status-badge`, `.data-table`, `.placeholder-card`, and `.quote-stage-tab` were consolidated into the new component language instead of duplicated.
- Quote list rendering now uses a presentation-only `statusBadgeClass(status)` helper to select visual badge variants without changing saved quote status values.

## Components Deferred Or Not Expanded

- ConfirmationDialog was not implemented as a full JavaScript flow because existing destructive actions still use browser confirmation prompts and changing that behavior would affect interaction logic.
- Modal was normalized as a surface style only; existing modal open/close flows were preserved.
- DropdownMenu was normalized through CSS and the existing topbar user menu; no new dropdown framework was introduced.
- DataTable remains intentionally simple: no sorting, pagination, virtual scrolling, or column model was added.

## Verification Surface

Added an internal development-only component preview section:

- `componentLibraryView`
- Open with `?dev=components`

This allows visual checks for components without redesigning dashboard, quote builder, catalog, quotes, or clients pages.

## Files Modified In This Stage

- `www/index.html`
- `MIGRATION_NOTES.md`

## Validation Results

- Component presence sanity check: PageHeader, ContentCard, MetricCard, Button, IconButton, form controls, StatusBadge variants, Avatar, DropdownMenu, Tabs, DataTable, EmptyState, LoadingState, ErrorState, Alert, Modal surface, Skeleton, ProgressBar, `componentLibraryView`, and `statusBadgeClass` are present.
- App structure sanity check: one `<main>`, one `</main>`, component-library mode and `?dev=components` hook are present.
- Phase 2 validation: `PHASE2 VALIDATION: OK`.
- HealthCheck: `HEALTHCHECK: OK`.
- QA checklist: `QA CHECKLIST: OK`.
- Lint: not available; no package manifest or lint runner exists.
- Type checking: not available; no TypeScript configuration or typecheck runner exists.
- Automated JS tests: attempted, but `node` is not available in this terminal PATH.
- Production build: not available; this project has no package manifest or build step.

---

## AppShell Layout Stage

Date: 2026-07-12

## Scope Completed

Implemented only the main application layout shell:

- AppShell wrapper.
- Sidebar.
- Topbar.
- Main content area.
- Responsive navigation behavior.

Dashboard content, quote-builder content, catalog data, customer/quote persistence, quote calculation logic, PDF/print behavior, and business data were not intentionally changed.

## Components Created

- `app-shell`: root layout container for sidebar plus workspace.
- `app-workspace`: topbar plus scrollable main area.
- `sidebar-scrim`: mobile drawer overlay.
- `sidebar-brand`: logo, app name, company name, collapse control.
- Expanded/collapsed sidebar navigation.
- Mobile sidebar drawer.
- Topbar global search placeholder.
- Topbar Miami location pill.
- Topbar notification placeholder.
- Topbar user menu placeholder.

## Components Reused

- Existing `dashboardView`.
- Existing `quotesView`.
- Existing `customersView`, reused as the functional Clients destination.
- Existing `catalogView`.
- Existing `placeholderView` for planned pages.
- Existing quote setup controls in the sidebar were preserved to avoid breaking the quote workflow.
- Existing configuration modal remains the Settings action while the full settings page is still provisional.

## Navigation

Sidebar entries now include:

- Dashboard
- Leads
- Quotes
- Clients
- Appointments
- Inventory
- Tools
- Catalog
- Settings

Implemented behavior:

- Dashboard opens the existing dashboard.
- Quotes opens the existing saved quotes table.
- Clients opens the existing customer records view.
- Catalog opens the existing catalog view.
- Leads, Appointments, Inventory, Tools, and Settings route to clear placeholder states.

## Responsive Behavior

- Desktop: full sidebar, sticky topbar, wide content area.
- Laptop/tablet: sidebar can collapse; content padding reduces.
- Mobile: sidebar becomes a drawer with scrim overlay; Escape closes the drawer; the topbar simplifies and wraps search onto its own row when needed.
- Collapsed desktop sidebar exposes native `title` labels and CSS tooltip labels using `aria-label`.

## Accessibility Decisions

- Sidebar uses a real `aside` with `aria-label`.
- Navigation buttons are real buttons.
- Active navigation sets `aria-current="page"`.
- Drawer toggle uses `aria-controls` and `aria-expanded`.
- User menu uses `aria-haspopup="menu"` and `aria-expanded`.
- Escape closes the mobile drawer and user menu.
- Mobile drawer moves focus to the first nav item when opened and returns focus to the menu button when closed with Escape.
- Global search is visual-only for now, marked `readonly` and `aria-disabled="true"` instead of `disabled` so it remains understandable to assistive technology.

## Files Modified In This Stage

- `www/index.html`
- `MIGRATION_NOTES.md`

## Validation Results

- AppShell structure sanity check: one `app-shell`, one `app-workspace`, one `<main>`, one `</main>`, and 9 sidebar navigation buttons.
- Route presence check: Dashboard, Leads, Quotes, Clients, Appointments, Inventory, Tools, Catalog, and Settings all present.
- Phase 2 validation: `PHASE2 VALIDATION: OK`.
- HealthCheck: `HEALTHCHECK: OK`.
- QA checklist: `QA CHECKLIST: OK`.
- Lint: not available; no package manifest or lint runner exists.
- Type checking: not available; no TypeScript configuration or typecheck runner exists.
- Automated JS tests: attempted, but `node` is not available in this terminal PATH.
- Production build: not available; this project has no package manifest or build step.

---

## Global Design System Stage

Date: 2026-07-12

## Scope Completed

Implemented only the global design-system foundation for the existing static HTML/CSS/JavaScript app.

No business logic, routing, quote calculation, catalog data, local storage, PDF/print behavior, or feature flow was intentionally changed.

## Tokens Created

Created centralized CSS custom properties in `www/index.html` using the `--ds-*` namespace.

### Palette

- Deep Navy: `--ds-color-deep-navy: #0F2A44`
- Teal: `--ds-color-teal: #00A7A6`
- Coral: `--ds-color-coral: #FF6B5E`
- Seafoam: `--ds-color-seafoam: #BFEBE3`
- Sand: `--ds-color-sand: #F6F1E8`
- Sky: `--ds-color-sky: #E6F7FB`
- White: `--ds-color-white: #FFFFFF`

### Semantic Colors

- Main background: `--ds-bg`
- Secondary background: `--ds-bg-secondary`
- Surface: `--ds-surface`
- Muted surface: `--ds-surface-muted`
- Hover surface: `--ds-surface-hover`
- Primary text: `--ds-text`
- Secondary text: `--ds-text-secondary`
- Disabled text: `--ds-text-disabled`
- Borders: `--ds-border`, `--ds-border-strong`
- Hover: `--ds-hover`
- Focus: `--ds-focus`
- Success: `--ds-success`, `--ds-success-bg`
- Warning: `--ds-warning`, `--ds-warning-bg`
- Error: `--ds-error`, `--ds-error-bg`
- Info: `--ds-info`, `--ds-info-bg`

### Typography

- Headings: `--ds-font-heading`, using Sora with Inter/system fallbacks.
- Body/forms/tables: `--ds-font-body`, using Inter with system fallbacks.
- Monospace values: `--ds-font-mono`, using Roboto Mono with system fallbacks.

Scale:

- Display: `--ds-text-display`
- H1: `--ds-text-h1`
- H2: `--ds-text-h2`
- H3: `--ds-text-h3`
- Body: `--ds-text-body`
- Small: `--ds-text-small`
- Caption: `--ds-text-caption`
- Labels: `--ds-text-label`

### Spacing, Radius, Shadows, Controls

- Spacing tokens: `--ds-space-1` through `--ds-space-10`.
- Radius tokens: `--ds-radius-xs`, `--ds-radius-sm`, `--ds-radius-md`, `--ds-radius-lg`, `--ds-radius-xl`, `--ds-radius-pill`.
- Shadows: `--ds-shadow-xs`, `--ds-shadow-sm`, `--ds-shadow-md`, `--ds-shadow-focus`.
- Control heights: `--ds-control-height-sm`, `--ds-control-height`, `--ds-control-height-lg`.
- Max widths: `--ds-container-max`, `--ds-content-max`.
- Motion: `--ds-transition-fast`, `--ds-transition`.
- Z-index: `--ds-z-topbar`, `--ds-z-sidebar`, `--ds-z-modal`, `--ds-z-toast`.
- Breakpoint references: `--ds-bp-mobile`, `--ds-bp-tablet`, `--ds-bp-desktop`.

## Fundamental Components Normalized

- Body typography and background.
- Topbar surface and controls.
- Sidebar color contrast, navigation states, and form controls.
- Global buttons:
  - Primary
  - Secondary
  - Outline
  - Ghost
  - Destructive
  - Icon
- Shared form controls:
  - Hover
  - Focus
  - Disabled
  - Error states via `[aria-invalid="true"]`, `.is-error`, `.error`
  - Validation message classes
- Cards and panels.
- Tables.
- Status badges.
- Quote summary surface and existing quote table surfaces.

## Technical Decisions

- Kept all work inside the current static architecture.
- No UI library was added.
- Added Sora through the existing Google Fonts request because the app already loads web fonts from Google Fonts.
- Retained legacy variables and mapped them to the new design tokens to reduce risk for older components.
- Did not remove old CSS because several modals and quote-builder controls still depend on inherited class names.
- Avoided changing markup, IDs, JavaScript functions, data files, calculation services, storage services, or print/PDF flow.

## Files Modified In This Stage

- `www/index.html`
- `MIGRATION_NOTES.md`

## Dependencies Added

- No package or UI library dependencies were added.
- The existing Google Fonts stylesheet now also requests Sora.

## Validation Results

- Phase 2 validation: `PHASE2 VALIDATION: OK`.
- HealthCheck: `HEALTHCHECK: OK`.
- QA checklist: `QA CHECKLIST: OK`.
- Lint: not available; no package manifest or lint runner exists in this static app.
- Type checking: not available; no TypeScript configuration or typecheck runner exists.
- Automated JS tests: attempted, but `node` is not available in this terminal PATH.
- Production build: not available; this project has no package manifest or build step.
- Token sanity check: `--ds-*` variables are present and the corrected legacy `--orange` alias points to `--ds-color-coral`.

---

Date: 2026-07-12

## Scope Completed

Implemented the first migration stage only: brand separation and centralized Miami configuration.

No pricing formulas, equipment logic, quote calculation logic, PDF/print flow, or full UI redesign were intentionally changed.

## Centralized Configuration Created

Created:

- `www/data/company-config.js`

Current provisional values:

- Company name: Miami Food Trailer Company
- Application name: Miami Trailer Quote
- Single location: Miami, Florida
- Currency: USD
- Primary language: English
- Future secondary language: Spanish
- Timezone: America/New_York
- Logo: `www/logo-placeholder.svg`
- Website, address, phone, and email: blank placeholders

## References Removed or Replaced

- Legacy visible company name replaced with Miami Food Trailer Company.
- Browser title updated to Miami Trailer Quote.
- Legacy logo image references replaced with `logo-placeholder.svg`.
- Legacy localStorage keys renamed for theme and palette.
- Legacy config export filename renamed.
- Legacy floor-plan export prefix renamed.
- Legacy website fallbacks removed.
- Multi-location branch config external files reduced to Miami-only.
- Inspection reference page replaced with a Miami-only placeholder page.
- Runtime app version updated to migration version `0.1.0`.
- Installer and scheduled backup names updated to Miami Trailer Quote naming.

## Files Modified

- `README.md`
- `GUIA_INSTALACION_Y_USO.md`
- `START_APP_V1.cmd`
- `INSTALAR_APP_V1.cmd`
- `SETUP_DAILY_BACKUP.cmd`
- `REMOVE_DAILY_BACKUP_TASK.cmd`
- `server/QuoteBuilderServer.ps1`
- `server/Stop-QuoteBuilderServer.ps1`
- `www/index.html`
- `www/dealerships_v4_1.html`
- `www/data/company-config.js`
- `www/data/phase2-branches.json`
- `www/data/phase2-rules.json`
- `www/data/phase2-notes-data.js`
- `www/data/app-version.js`
- `www/data/catalog-data.js`
- `www/logo-placeholder.svg`

## Files Removed or Replaced

- Removed copied legacy JPG logo asset from runtime.
- Replaced the previous multi-location inspection matrix with a Miami placeholder page.

## Pending Client Inputs

- Final company logo.
- Final brand palette.
- Official website URL.
- Miami business address.
- Company phone number.
- Company email.
- Approved Miami inspection/compliance notes.
- Final product catalog.
- Final equipment list.
- Final prices.
- Decision on whether quote history must be saved locally or centrally.

## Errors Found and Corrected

- A mechanical replacement briefly pointed the palette reset to a non-existent preset. Corrected to `miami_blue`.
- A regex replacement inserted literal PowerShell newline escapes in `index.html`. Corrected to valid JavaScript.
- Optional PowerShell server mode could not be fully verified in this environment because `System.Net.HttpListener` was blocked. File mode remains the supported run path for this stage.

## Validation Results

- File mode: opened `www/index.html` successfully.
- Phase 2 validation: `PHASE2 VALIDATION: OK`.
- HealthCheck: `HEALTHCHECK: OK`.
- Lint: not available; this project has no lint runner or package manifest.
- Tests: not available; this project has no automated test runner.
- Production build: not available; this project has no build step.
- Optional server mode: still blocked in this environment by `System.Net.HttpListener`.
- Final legacy brand search: no runtime or active documentation matches outside the historical audit file.

## Remaining Legacy Technical Names

Some internal function names still mention old branch-specific logic from the inherited calculation engine. Those functions are inactive for the Miami-only branch and were left in place to avoid changing the quote engine during this stage.

The temporary demo catalog still contains prices by legacy branch codes because removing those maps would be a catalog/data migration, which is intentionally deferred until the final Miami catalog and prices are available.

---

# Visual Redesign Stage - Dashboard Shell

Date: 2026-07-12

## Scope Completed

Implemented the visual and structural redesign stage only. Catalog data, equipment data, pricing formulas, quote calculations, authentication, database storage, and PDF/export behavior were not intentionally changed.

## New Visual Structure

- Added a dashboard-style application shell.
- Added a persistent top bar with application name, Miami location, provisional user space, settings access, and responsive sidebar toggle.
- Added a left navigation rail with:
  - Dashboard
  - New Quote
  - Quotes
  - Customers
  - Catalog
  - Settings
- Replaced the old visible home experience with a dashboard view.
- Added placeholder states for unfinished sections.
- Kept the existing quote builder flow inside the new shell to preserve behavior.

## Dashboard Created

The dashboard now includes demo-only cards for:

- Total Quotes
- Draft Quotes
- Sent Quotes
- Approved Quotes
- Total Quoted Value

It also includes a simple Recent Quotes table using demo data only.

## New Quote Layout

The quote builder now sits inside a redesigned quote workspace with:

- Section navigation tabs:
  - Customer Information
  - Trailer Configuration
  - Business Concept
  - Equipment
  - Additional Features
  - Pricing
  - Review
- A sticky Quote Summary panel that reads the current quote totals from the existing calculation output.
- The original line item table, fees, totals, and quote actions remain in place.

## Components Created or Improved

- Dashboard metric cards.
- Simple data table styling.
- Sidebar navigation buttons.
- Top bar app controls.
- Placeholder/empty-state card.
- Quote section tabs.
- Quote summary panel.
- Status badges.
- Shared button styling for dashboard actions.
- Responsive sidebar behavior for tablet-sized screens.
- Focus-visible states for keyboard navigation.

## Components Replaced

- The visible old home hub was superseded by the dashboard view.
- The old top bar presentation was replaced with a cleaner app header.
- The branch/dealership wording in visible controls was replaced with Miami/location wording.

## Design Decisions

- The redesign uses only existing HTML, CSS, and JavaScript.
- No new dependencies were added.
- The quote engine was not rewritten; existing IDs and calculation functions were preserved.
- The summary panel reads from existing totals instead of introducing a parallel pricing model.
- Unfinished sections remain placeholders to avoid premature feature work.
- The visual style moves away from the inherited dark/red interface toward a lighter professional sales dashboard.

## Placeholder Pages

The following navigation sections are intentionally placeholders in this stage:

- Quotes
- Customers
- Catalog
- Settings

## Files Modified In This Stage

- `www/index.html`
- `MIGRATION_NOTES.md`

## Validation Results

- Phase 2 validation: `PHASE2 VALIDATION: OK`.
- HealthCheck: `HEALTHCHECK: OK`.
- Lint: not available; this project still has no package manifest or lint runner.
- Tests: not available; this project still has no automated test runner.
- Production build: not available; this project is a static HTML/CSS/JS app with no build step.
- Browser visual check: attempted through the Codex in-app browser, but local `file://` navigation was blocked by browser policy and the temporary local server could not be reached from that browser context.
- Final visible legacy text search: no matches for old company name or remaining Spanish branch labels in active runtime files.

## Elements Still Pending

- Final visual QA in a normal desktop browser.
- Final tablet QA in a normal desktop browser or physical tablet.
- Final brand palette.
- Final logo.
- Final customer-facing copy.
- Real quote history source.
- Future replacement of the demo dashboard data.

---

# Provisional Catalog Data Stage

Date: 2026-07-12

## Scope Completed

Created a centralized provisional commercial catalog for Miami demo use. The quote calculation engine was not rewritten during this stage.

## Data Structure Created

Created:

- `www/data/provisional-catalog.js`
- `www/services/catalog-service.js`
- `server/Validate-ProvisionalCatalog.ps1`
- `CLIENT_INFORMATION_REQUIRED.md`

The provisional catalog includes:

- Trailer sizes.
- Business concepts.
- Equipment categories.
- Equipment.
- Additional features.
- Pricing rules.
- Quote terms.

All provisional prices are marked with `isProvisionalPrice` or `isProvisional`, and the catalog metadata uses `priceStatus: "PROVISIONAL_DEMO_ONLY"`.

## Record Counts

- Trailer sizes: 6.
- Business concepts: 10.
- Equipment categories: 10.
- Equipment: 18.
- Additional features: 8.
- Pricing rules: 4.
- Quote terms: 4.
- Total unique IDs validated: 60.

## Services Created

Created browser-local service objects:

- `catalogService`
- `trailerService`
- `equipmentService`
- `conceptService`

The services provide list, filter, lookup, recommendation, money-formatting, and reference-validation helpers. This keeps the UI from reading the raw data object directly and leaves a path to replace the local source with an API later.

## Catalog UI Connected

The `Catalog` navigation section now displays:

- Trailer sizes.
- Business concepts.
- Equipment.
- Equipment categories through the category filter.
- Additional features.
- Provisional price indicators.
- Active/inactive badges.

Current UI capabilities:

- Search records.
- Filter equipment by category.
- View active status.
- Identify provisional demo prices.
- View concept-to-equipment recommendations.

## Validation Results

- Provisional catalog validation: `PROVISIONAL CATALOG VALIDATION: OK`.
- Total unique IDs: 60.
- Phase 2 validation: `PHASE2 VALIDATION: OK`.
- HealthCheck: `HEALTHCHECK: OK`.
- Lint: not available; this project has no package manifest or lint runner.
- Tests: not available; this project has no automated test runner.
- Production build: not available; this project is still a static HTML/CSS/JS app with no build step.

## Replacement Path For Prices

Replace provisional prices in `www/data/provisional-catalog.js`:

- `trailerSizes[].provisionalBasePrice`
- `equipment[].provisionalPrice`
- `additionalFeatures[].provisionalPrice`
- `pricingRules[].value`

When approved commercial prices arrive, update those fields and change the metadata `priceStatus` from `PROVISIONAL_DEMO_ONLY` to an approved status. The UI will pick up the new values through `catalogService` without component changes.

## Deferred Work

- The inherited quote engine still uses `www/data/catalog-data.js` for actual quote calculations.
- A later stage should map the provisional catalog records into the quote engine or replace the inherited quote data adapter.
- Full catalog editing is deferred.
- API-backed catalog persistence is deferred.

---

# Quote Calculation Engine Stage

Date: 2026-07-12

## Scope Completed

Created a centralized pure quote calculation engine and connected the new quote screen totals to it. PDF generation was not implemented.

## Engine Created

Created:

- `www/services/quote-calculation-engine.js`
- `tests/quote-calculation-engine.tests.js`

The engine exposes:

- `calculateBasePrice`
- `calculateEquipmentSubtotal`
- `calculateAdditionalFeaturesSubtotal`
- `calculateFeesSubtotal`
- `calculateDiscount`
- `calculateTaxableSubtotal`
- `calculateTax`
- `calculateQuoteTotal`
- `calculateDownPayment`
- `calculateRemainingBalance`
- `calculateQuote`

## Formula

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

## Integration

- `www/index.html` now loads `www/services/quote-calculation-engine.js`.
- The existing `calcTotals()` function now prepares input data and delegates commercial calculations to `quoteCalculationEngine.calculateQuote(...)`.
- The quote summary panel reads from `window.currentQuoteCalculation`.
- Configuration now includes optional discount and down payment controls.

## Behaviors Covered

- Quantities.
- Unit prices.
- Free items.
- Fixed discounts.
- Percentage discounts.
- Fixed fees.
- Percentage fees.
- Taxes on/off.
- Fixed down payment.
- Percentage down payment.
- Monetary rounding to two decimals.
- Empty values.
- Invalid negative quantities.
- Inactive equipment/items.
- Capped discounts.
- Non-negative totals.

## Tests Added

Added 15 tests covering:

- Base-only quote.
- Base plus equipment.
- Multiple equipment quantities.
- Additional features.
- Fixed discount.
- Percentage discount.
- Tax.
- Fixed down payment.
- Percentage down payment.
- Remaining balance.
- Empty values.
- Negative quantities.
- Discount greater than subtotal.
- Monetary rounding.
- Complete quote.

## Validation Results

- Quote calculation tests: 15 passed.
- Provisional catalog validation: `PROVISIONAL CATALOG VALIDATION: OK`.
- Phase 2 validation: `PHASE2 VALIDATION: OK`.
- HealthCheck: `HEALTHCHECK: OK`.
- Lint: not available; no package manifest or lint runner exists.
- Production build: not available; this project is still a static HTML/CSS/JS app with no build step.

## Deferred Work

- Connect future PDF generation to `window.currentQuoteCalculation` or directly to `quoteCalculationEngine.calculateQuote(...)`.
- Add a formal JavaScript test runner if/when the project gains a package manifest.
- Replace inherited quote data adapter in a separate stage.

---

# Customer And Quote Persistence Stage

Date: 2026-07-12

## Scope Completed

Implemented customer management and quote persistence using a local service layer. Authentication and remote database storage were not implemented.

## Services Created

Created:

- `www/services/customer-quote-service.js`

Exposed browser services:

- `customerService`
- `quoteService`

The UI does not access `localStorage` directly for customers or quotes.

## Customer Data

Customer records support:

- First name.
- Last name.
- Business name.
- Email.
- Phone.
- Address.
- City.
- State.
- ZIP code.
- Preferred language.
- Food concept.
- Number of workers.
- Financing interest.
- Notes.

## Quote Data

Saved quotes include:

- Unique ID.
- Quote number.
- Created date.
- Updated date.
- Expiration date.
- Status.
- Customer.
- Seller.
- Miami branch.
- Trailer configuration.
- Business concept.
- Equipment.
- Additional features.
- Fees.
- Discounts.
- Taxes.
- Calculation breakdown.
- Final total.
- Down payment.
- Remaining balance.
- Notes.
- Terms and conditions.

## Quote Statuses

- Draft.
- Sent.
- Viewed.
- Approved.
- Rejected.
- Expired.
- Converted to Sale.

## Quote Number Format

Quote numbers are generated centrally by `quoteService`:

```text
MIA-YYYY-0001
```

Example:

```text
MIA-2026-0001
```

The generator tracks the year and sequence in local storage and avoids duplicates already present in saved quotes.

## UI Connected

- `Quotes` now shows a searchable/filterable table with quote number, customer, business, date, status, total, and actions.
- `Customers` now shows a lightweight customer table with name, business, email, phone, quote count, total quoted value, and last quote date.
- New quote screen can save drafts and mark quotes as sent.
- Saved quotes can be edited, duplicated, deleted, and have status changed.
- Delete actions require confirmation.
- Unsaved quote changes trigger a browser warning when leaving/reloading where supported.

## Tests Added

Created:

- `tests/customer-quote-service.tests.js`

Covered:

- Unique quote number generation.
- Quote creation.
- Quote update.
- Quote duplication.
- Quote deletion.
- Search and status filters.
- Customer validation.
- Recovery from invalid stored data.

## Validation Results

- Customer and quote service tests: 8 passed.
- Persistence simulation: create, reload, edit, duplicate, delete copy all passed.
- Quote calculation tests: 15 passed.
- Provisional catalog validation: `PROVISIONAL CATALOG VALIDATION: OK`.
- Phase 2 validation: `PHASE2 VALIDATION: OK`.
- HealthCheck: `HEALTHCHECK: OK`.
- Lint: not available; no package manifest or lint runner exists.
- Production build: not available; this project remains a static HTML/CSS/JS app with no build step.

## Current Limitations

- Persistence is local to the browser profile.
- No authentication or user ownership.
- No remote database.
- No server-side quote number locking.
- File-mode users can lose records if browser storage is cleared.
- Saved quote runtime snapshots are temporary and should be replaced by a formal quote schema/API in the database stage.
