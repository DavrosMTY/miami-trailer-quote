# Technical Rules Architecture

Technical rules are profile-owned JSON documents under `profiles/<profile>/technical-rules`. The build resolves and freezes them into `appProfile.technicalRules`; UI code never reads files. `profileTechnicalRulesService` owns validation, evaluation, preview, application, decisions, diagnostics, and trigger-removal restoration.

Shared code contains no Miami identifiers. Commercial targets resolve through the catalog and prices resolve only through `profilePricingService`. Applying creates a snapshot with profile, catalog, rules, rationale, and price-source metadata. Existing systems are not removed automatically.

The feature is advisory. It does not certify code or inspection compliance.

Template apply/merge/replace/remove and Advanced Builder return both trigger Technical Systems and Technical Capacity reevaluation. Compatible manual decisions are retained; removed triggers make dependent recommendations stale/reviewable, and packages are never silently removed.
