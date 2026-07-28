# White-label technical debt

| Risk | Classification | Disposition |
|---|---|---|
| `catalog-data.js` legacy source | medium | Keep isolated; remove after profile migration is proven. |
| Remaining inline handlers | medium | Refactor after release stabilization. |
| Native PDF export | deferred | Current print/document model remains authoritative. |
| Code signing | high | Required decision before external distribution. |
| Updater | deferred | Explicitly outside phase 4G. |
| Licensing | deferred | Explicitly outside phase 4G. |
| Provisional terms | high | Require legal and commercial approval per client. |
| Legal/commercial validation | blocker | Blocks the affected client production release. |
| Physical installation tests | high | Required on clean Windows accounts. |
| Rust/Node warnings | low | Record and triage during release QA. |
| Independent customer editor | deferred | Commercial/product enhancement, not audit scope. |
| Complete Quote Builder visual validation | high | Required for each production profile. |
