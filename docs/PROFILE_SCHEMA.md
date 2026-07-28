# Profile schema

Commercial catalog and Price Book companion data are profile-scoped. `itemId`, `priceRecordId`, and `sourceId` are stable safe identifiers. This domain remains separate from `technicalData`; cross-domain links are references only.

Profiles may include `technical-data/registry-index.json` with schemaVersion, profileId, dataVersion, records, sources, packageIds, and snapshots. Profile builds validate identity and embed the registry in the immutable runtime profile.

Profiles may own JSON documents under `technical-rules/`; profile validation enforces isolation, bounded safe schema, cycles, and catalog references.

`commercialConfig.templates` may reference one profile-confined JSON document with schema version 1, matching profile/currency, bounded items, and catalog-valid trailer/equipment references.

Document references live in `documentsConfig` and resolve to the profile's `quote-document.json`, `print-theme.json`, and `terms.json`. All use schema version 1, local profile-confined paths and shared defaults; future versions and URL-like configuration fail closed. See `PROFILE_DOCUMENT_CONFIG.md`.

Build identity now requires executable, bundle, installer filename, backup/recovery/log subdirectories and update-channel placeholder fields. Windows names and relative components are validated before overlay generation.

Commercial references live in `commercialConfig`; their envelopes are described by catalog, pricing and business-rules schemas and validated as a cross-file graph before build.

The formal JSON Schema is `profiles/_schema/profile.schema.json`; schema version 1 is the only supported version. Runtime/build validation additionally verifies referenced files, all feature flags, secret-like keys and cross-profile uniqueness.

Visual fields are described by `profiles/_schema/branding.schema.json`. Runtime validation also checks complete colors, safe plain-text display strings and local PNG/ICO asset existence, extension and size.

`profileId` and `companyId` are lowercase slugs. `appIdentifier` is a reverse-domain identifier. Database files are simple relative `.sqlite3` filenames. Quote prefixes are normalized uppercase alphanumerics of 2–8 characters. Asset and component paths must be relative, must not contain `..` or backslashes, and must remain within the selected profile.

A future `schemaVersion` fails closed. Missing corporate information is represented by `null`, never invented.

`technical-capacity/` may define domain packages, trailer capacities, calculation rules, active domains, version fields, and Ready policy. Incomplete packages remain data records only: runtime eligibility requires active status, complete metadata, valid capacity, profile ownership, and pricing resolution.
