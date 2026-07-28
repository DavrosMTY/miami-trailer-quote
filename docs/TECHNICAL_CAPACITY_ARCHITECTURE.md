# Technical Capacity Architecture

`profileTechnicalRulesService` decides whether a system or review is needed. `profileTechnicalCapacityService` independently compares known demand with known profile capacity. The UI consumes only the service API.

The analysis is deterministic, profile-isolated, limited to 500 equipment lines, and stored with its analysis, rules, catalog, source, and metadata versions. Historical analyses are retained; current metadata must not silently replace them.

This is commercial planning support, not engineering, inspection approval, certified sizing, structural certification, or legal/code compliance.
