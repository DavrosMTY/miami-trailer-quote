# White-label document audit

Phase 4E audit baseline: `feature/white-label-isolated-builds` at `2d27ba571244ef020cf08416cd52efe03c373ce0`.

| Area | Previous state | Classification | Phase 4E disposition |
|---|---|---|---|
| Print action | Quote Builder called `window.print()` directly | Unsafe hardcode | Routed through `quoteDocumentService` |
| Printable HTML | The live application DOM was the printable document | Quote data / unsafe hardcode | Replaced by HTML rendered from a saved quote model |
| Print CSS | Large legacy `@media print` rules in `www/index.html` | Shared logic | Kept for compatibility; the new window has isolated Letter CSS |
| PDF library | None | Shared logic | No heavy dependency added; Windows Print to PDF is used |
| File names | No document-specific naming policy | Profile rule | Safe deterministic `filenamePattern` |
| Header/logo/colors | UI branding and Miami-oriented presentation | Branding | Read from the active profile and packaged local asset |
| Address/contact/branch | Profile contact existed but was not a document contract | Branding | Visibility and branch display are profile controlled |
| Customer/trailer/equipment | Read by the live UI | Quote data | Read from the persisted quote snapshots |
| Prices/totals | UI calculation result | Quote data | Preserved from the saved breakdown; never rebuilt from current catalog prices |
| Terms | Miami provisional terms in `rules/terms.json` | Commercial content | Copied verbatim into versioned Miami document terms and marked provisional |
| Warranty | No approved warranty text | Commercial content | Empty and hidden; none invented |
| “Miami” text | Valid only for the Miami identity | Branding | Confined to Miami profile/output; isolation tests reject it in Sample |

Searches covered PDF/export/print calls, `@media print`, file-name strings, logos, addresses, terms, warranties, Miami literals, DOM reads, and PDF dependencies. The only production quote-print entry point was the direct `window.print()` button. Document rendering now has no DOM-query dependency and no external server.
