# Technical Capacity Architecture

`profileTechnicalRulesService` decides whether a system or review is needed. `profileTechnicalCapacityService` independently compares known demand with known profile capacity. The UI consumes only the service API.

The analysis is deterministic, profile-isolated, limited to 500 equipment lines, and stored with its analysis, rules, catalog, source, and metadata versions. Historical analyses are retained; current metadata must not silently replace them.

This is commercial planning support, not engineering, inspection approval, certified sizing, structural certification, or legal/code compliance.

The workflow is Analyze → View Details → Preview → explicit Apply/Keep Current/Review Later. Apply accepts only a complete, active, profile-owned package with a valid capacity and a price from `profilePricingService`; it stores a before/after snapshot and uses integer cents. Remove is explicit and package-scoped. Miami has no applicable package, so it displays `No compatible package available` and `Technical review required`.
