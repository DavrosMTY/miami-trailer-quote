# Document security and privacy

All customer, seller, notes, line-item, terms, and branding strings are HTML escaped. Document configuration rejects HTTP(S), `data:` and `javascript:` references; logos are copied local PNG assets. Component paths are normalized and constrained to the selected profile, preventing traversal or cross-profile reads.

Model validation rejects future schemas, missing identities, invalid collections, non-finite amounts, and remote logo URLs. Filename normalization handles Windows-reserved characters, slashes, controls, repeated spaces, empty names and length.

The rendered document intentionally omits internal IDs, local paths, AppData locations, SQLite details, diagnostics, secrets and customer fields not selected by the template. No external resources or servers are used. SVG document assets are not accepted by the branding asset pipeline.

This is output hardening, not legal approval. Provisional terms are visibly labelled and warranty content remains hidden unless an approved profile explicitly supplies it.
