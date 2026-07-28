# Technical Capacity QA runtime harness

## QA 0.3.0-qa.10 multi-Draft persistence

The session marker authorizes any number of individually tagged QA Drafts. `status`
reports `qaQuotes`, `qaQuoteIds`, `evidenceDraftId`, `currentOpenDraftId`,
`activeScenarioQuoteId`, and `sessionQuoteIds` without treating historical evidence
as the currently open Draft. `save-diagnose` performs read-only SQLite integrity,
foreign-key, customer, quote, session-link, and constraint observations.

The qa.9 failure occurred at `QUOTE_INSERT`: guided equipment used its catalog ID as
the global `quote_items.id`, so the same equipment in a second Draft violated the
primary key. qa.10 derives a stable quote-scoped instance ID while retaining the
catalog ID in `catalog_item_id`. A newly created customer is compensated if the
quote insert fails. Existing Customer uses the selected ID and snapshot-only mode.

The prior prepare handlers changed only the WebView-local `scenario` variable and the dialog label. They never wrote the Draft or SQLite, while the CLI attempted to infer a nonexistent `quoteObservation.scenarioId`; this produced the false “prepared” confirmation with `activeScenario: null`.

The single source of truth is now `app_metadata.qa_technical_capacity_manual_fixture`. Scenario preparation validates the QA session and current tagged Draft, writes a controlled synthetic `metadata.guidedState.qaScenario`, writes `activeScenario`, `activeQuoteId`, `scenarioPreparedAt`, and `scenarioVersion`, and reads both records back before showing success. On failure it restores the prior quote and marker. Reopening the status dialog reloads SQLite.

The certification banner previously shared `position: sticky; top: 0` with the application topbar while using a higher stacking level. It covered the upper topbar hit area and intercepted the real **New Quote** click. The runtime now publishes the measured banner height through `--qa-runtime-banner-height`, offsets the topbar, and disables banner pointer events except on **View QA Status**. Closing the native dialog removes its backdrop and restores focus; disabling the runtime removes its dialog, banner, and offset.

New Drafts created while an authorized fixture is active persist `qaCertification: true` and the exact `qaSessionId`. Draft creation, editing, continuation, navigation, and saving remain available. Run `npm.cmd run app:smoke:capacity-qa-new-quote:installed` for the installed coordinate-click check and session-scoped cleanup. This is support evidence, not completion of manual certification.

The installed manual-certification workflow previously wrote `qa_technical_capacity_manual_fixture` to the `app_metadata` SQLite table, but only the Node certification scripts read it. The installed WebView therefore had no runtime path that could consume the authorization or expose the synthetic historical and removal scenarios.

The harness is compiled for the `qa` build channel and reads the marker only through the active SQLite provider. The closed schema requires version 1, fixture type `technical-capacity-manual-certification`, a safe Session ID, profile `miami-trailer`, the exact release version, `active: true`, creation and expiration timestamps no more than eight hours apart, and only the two allowlisted scenario IDs. SQLite contains no executable content, paths, SQL, catalog records, or prices.

Synthetic IDs, package data and integer-cent pricing live in `www/services/qa/manual-certification-fixtures.js`. They never modify `profiles/miami-trailer`, cannot appear without a valid session, and must be removed from a production bundle. The QA price is test-only and scoped to the QA quote/session.

When authorization is valid, the non-dismissible banner says **QA Manual Certification Active** and shows the abbreviated session, expiration, profile, release, and **View QA Status**. The dialog offers only **Prepare Historical Scenario**, **Prepare Removal Scenario**, and **Reset Current QA Scenario**. No free-form IDs, prices, files, expressions, or SQL are accepted.

Cleanup deletes the authorization marker and only customers/quotes containing the exact Session ID. Evidence and reports remain. Restart the app after cleanup and verify the banner is absent.

A production release temporarily excludes the QA modules and script references before compilation, inspects that exclusion, and restores the working overlay afterward. `buildChannel` and `releaseVersion` originate in generated build metadata, not the DOM or DevTools.

This harness enables manual execution; it is not evidence that the manual certification passed.
