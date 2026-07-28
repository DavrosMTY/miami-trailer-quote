# Technical Metadata Schema

Schema 1 registry records are the profile-driven source. Legacy catalog metadata remains a fallback classified as `legacy-existing-data`, `unverified` or `incomplete`, with explicit nulls.

Equipment may optionally provide `technical` sections for `dimensions`, `weight`, `electrical`, `gas`, `ventilation`, `fireSuppression`, `plumbing`, and `placement`, plus `technicalDataStatus`, `technicalDataSource`, and `technicalDataVersion`. Trailer metadata may optionally provide usable dimensions, wall lengths, equipment/payload limits, package IDs, worker guidance, service-window/reserved space, and the same provenance fields.

All fields are optional. Legacy catalog items remain valid. Missing or untrusted values produce `Data unavailable` semantics through `incomplete` or `review-required`; they are never synthesized.

Historical comparison covers catalog, capacity-rules, technical-data, source-item, and package versions. Domain-specific messages identify the affected metadata. Miami's missing watts, amps, voltage, phase, BTU, weights, payload, usable interior and clearances remain missing.
