# Guided Quote Builder Architecture

QA13 uses Unsaved, Saving, Saved, and Error. Debounced changes queue behind one active write and restore from SQLite by quote ID; visual indexes are never quote identity.

## Commercial Price Book integration (QA12)

Current values follow Price Book priority. Sellers can apply item/category percentage or fixed adjustments and direct final prices; advanced controls remain collapsed. Missing/provisional values remain labeled, and quote snapshots prevent silent historical repricing.

The Equipment step consumes `profileTechnicalRulesService` for the Technical Systems panel and applies catalog/pricing snapshots after explicit acceptance.

Phase 5B.1 routes profile template configuration exclusively through `profileTemplateService`. Preview and application reuse catalog, pricing, calculation, persistence, document, and Advanced Builder services.

Pricing uses the shared calculation engine and active-profile services. Review projects saved snapshots and warnings without creating a second quote or document system.

The Guided Quote Builder is a core, profile-configured workflow. Miami supplies identity, catalog, pricing, rules and the `quoteBuilder` configuration; the UI contains no Miami-only catalog decisions.

Bootstrap order is DOM, active profile, branding/catalog, SQLite, domain services, navigation, Guided Builder, application. `window.__APP_BOOT_STATUS__.guidedQuoteBuilder` becomes `ready`; initialization failures use the normal visible fatal-startup path.

The builder is a dedicated view with Customer, Trailer, Equipment, Pricing and Review panels, a persistent compact summary, progress states and an Advanced Builder fallback. Event delegation uses `addEventListener` after bootstrap and registers once.

Customer search, validation and selection belong to the shared core. Customer records and snapshots remain distinct through an explicit update scope. Trailer selection uses catalog snapshots while pricing is resolved independently through the active profile pricing service. Recommendations consume only profile service and capacity metadata.

Equipment catalog navigation, filtering, selection and quantities belong to the core. Profile services supply categories, items and prices. Favorites and recent selections use profile-scoped SQLite settings and never become quote fields.

Local Edition persists through `quoteService` and the active SQLite provider. Team Cloud, authentication, synchronization, licensing and updater work are deferred.

Technical Capacity is part of the same Guided quote and autosave lifecycle. Preview is read-only; Apply, Keep Current, Review Later and Remove mutate only after an explicit action. Advanced Builder saves first, keeps quote identity, and returns a compact affected-domain difference rather than overwriting historical analysis.
