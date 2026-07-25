# White-label commercial audit (pre-change)

Baseline: `feature/white-label-branding` at `e7e78546e0c8064c819425b7d9db5202b7c67fd8`.

| Classification | Sources | 4C decision |
| --- | --- | --- |
| Structured catalog | `www/data/provisional-catalog.js`: trailer sizes, equipment, categories, features, concepts, pricing rules and quote terms | Move verbatim into profile commercial files and serve through the active profile. Values remain provisional. |
| Legacy catalog/prices | `www/data/catalog-data.js` and the template/equipment maps in `www/index.html` | Keep as a compatibility adapter for the existing Quote Builder. Do not rewrite the calculation/UI data graph in 4C; document remaining extraction. |
| Business rules | `phase2-rules.json`, branch tax/fee values, quote defaults and provisional pricing rules | Represent existing structured rules in profile files; do not introduce new legal or commercial behavior. |
| Shared calculation | `quote-calculation-engine.js`, money utilities and domain totals | Do not change. Configuration is normalized before it reaches the existing engine. |
| Regional configuration | Currency, branch, tax jurisdiction and timezone | Reference active profile; no new jurisdiction logic. |
| Examples/fixtures | Test quote numbers, sample calculations and demo records | Retain or create isolated `_fixtures/sample-brand` QA data. |
| Deferred | PDF/print terms, the complete legacy multibranch blob, geocoding/distance pricing and approval workflows | No extraction or behavior change in 4C. |

Commercial sources contain provisional/demo values. Migration must preserve every decimal and string from the structured catalog and mark `source: "provisional"`.
