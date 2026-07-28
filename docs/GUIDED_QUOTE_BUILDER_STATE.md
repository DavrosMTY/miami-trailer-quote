# Guided Quote Builder State

`technicalSystems` persists evaluation/rules versions, last evaluation, recommendations, decisions, unresolved reviews, and blocking count; dialog state is not persisted.

Optional `template` metadata stores ID/name/version, applied time/mode, source profile, provided/modified/removed item IDs, and the applied snapshot. Equipment stores origin and manual-modification status; visual filters are excluded.

`pricing` stores integer-cent breakdown fields, adjustment mode/value/reason, currency, and calculation version. Formatted money is presentation only.

`guidedQuoteState` is owned by `guided-quote-builder.js`. It contains quote identity, status, current/completed steps, customer, trailer, equipment, pricing, notes, warnings, dirty/save state, timestamps, schema version and source profile.

The controlled API is `createGuidedQuote`, `loadGuidedQuote`, `updateGuidedQuoteSection`, `goToGuidedStep`, `saveGuidedDraft`, `resumeGuidedDraft`, `cancelGuidedQuote` and `getGuidedQuoteSummary`.

Customer state contains `customerId`, `snapshot`, `mode`, `validationStatus`, `updateScope` and advisory duplicate candidates. Trailer state contains `trailerId`, `snapshot`, `basePriceCents`, `recommendationContext`, `selectedAt` and `catalogVersion`.

Equipment state contains `items`, `selectedCategory`, `searchQuery`, `subtotalCents`, `itemCount` and `catalogVersion`. Each item uses integer cents and retains its source snapshot. Favorites and Recent intentionally remain in profile settings rather than quote state.

Drafts use the existing quote format and include metadata:

```json
{"builderMode":"guided","guidedBuilderVersion":"1.1","lastCompletedStep":"customer","currentStep":"trailer","sourceProfileId":"miami-trailer"}
```

The serialized guided state is metadata inside the same quote record, allowing restoration without a new table or incompatible format. IDs, steps and profile ownership are validated before loading.

`technicalCapacity` persists analysis/rules versions, last analysis, confidence, domain statuses, known/derived values, missing data, selected packages, recommendations, accepted/dismissed/pending IDs, blocking reviews, historical choice, metadata changes, decisions, and previous snapshots. Dialog-open state and filters are not persisted.
## Technical Capacity history

`technicalCapacity.historicalDecision` is `keep` or `recalculate`; `historicalDecisionVersion` suppresses the same resolved warning. `previousAnalysisSnapshots` retains the pre-recalculation or pre-removal state. Package decisions are recorded as `package-kept`, `package-review-later`, or `removed`. Cancel does not mutate state or schedule autosave.
