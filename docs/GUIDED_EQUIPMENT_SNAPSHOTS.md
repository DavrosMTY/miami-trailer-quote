# Guided Equipment Snapshots

Each selected item stores equipment ID, SKU, name, category, quantity, unit price cents, subtotal cents, complete catalog snapshot, included flag and added timestamp. Equipment state also stores catalog version, item count and subtotal cents.

The Quote Domain Model receives decimal compatibility fields plus the immutable snapshot, source profile and catalog version. Restoration prefers saved guided snapshots and does not recalculate historical prices from the current catalog.

Included-item handling is prepared: included lines contribute zero additional subtotal and cannot be removed through the ordinary action. The current profile has no reliable trailer inclusion metadata, so no included items are invented.
