# Technical Capacity Architecture

Technical Capacity resolves historical quote snapshots first and current verified registry records second, then falls back to legacy metadata without changing empty-registry behavior. Source, version, confidence, missing/conflict context, and last verification date travel with results.

`profileTechnicalRulesService` decides whether a system or review is needed. `profileTechnicalCapacityService` independently compares known demand with known profile capacity. The UI consumes only the service API.

The analysis is deterministic, profile-isolated, limited to 500 equipment lines, and stored with its analysis, rules, catalog, source, and metadata versions. Historical analyses are retained; current metadata must not silently replace them.

This is commercial planning support, not engineering, inspection approval, certified sizing, structural certification, or legal/code compliance.

The workflow is Analyze → View Details → Preview → explicit Apply/Keep Current/Review Later. Apply accepts only a complete, active, profile-owned package with a valid capacity and a price from `profilePricingService`; it stores a before/after snapshot and uses integer cents. Remove is explicit and package-scoped. Miami has no applicable package, so it displays `No compatible package available` and `Technical review required`.

Historical certification adds consent-gated dialogs when analysis, capacity rules, catalog, technical data, or package versions change. Keep Historical records the resolved version without recalculating; Recalculate presents domain, package, and pricing differences and preserves the prior snapshot before Apply; Cancel is write-free. Obsolete packages use a separate Keep Package, Remove Package, Review Later, or Cancel dialog. All package IDs and profile ownership are validated by the service, and UI submission guards prevent duplicate decisions.
