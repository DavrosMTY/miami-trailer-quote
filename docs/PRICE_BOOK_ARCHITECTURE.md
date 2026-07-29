# Price Book Architecture

Quote items retain resolved price snapshots. Resolution is override, active promotion, company list, suggested, provisional, legacy, then missing. Provisional, missing, and overridden labels are seller-visible; internal economics stay out of client documents.

Price records preserve acquisition cost, supplier reference, market reference, company list, minimum, suggested, promotion, quote override, provisional, and legacy values as separate facts. A market reference cannot be `confirmed-internal`.

Resolution order is custom quote override, valid promotion, company list, suggested selling, provisional estimate, legacy price, then missing. Quotes retain snapshots and are not recalculated automatically.

`markup = profit / cost`; `margin = profit / selling price`. Invalid arithmetic is guarded. Landed cost is a configurable estimate and never an invoice or confirmed cost.
