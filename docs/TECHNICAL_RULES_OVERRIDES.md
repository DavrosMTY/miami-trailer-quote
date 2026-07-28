# Technical Rules Overrides

Decisions store rule ID, decision, optional reason, timestamp, affected item IDs, and rules version. Required and blocking-review dismissals require a reason. Restoration marks decisions as applicable or `trigger-removed`.

Historical snapshots preserve rules, catalog, profile, rationale, and price source. Future rule versions must not silently re-evaluate historical quotes.
