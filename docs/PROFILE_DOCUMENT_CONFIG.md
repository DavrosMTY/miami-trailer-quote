# Profile document configuration

Every profile declares `documentsConfig` references to:

- `documents/quote-document.json`: title, optional sections, visible contact fields, page settings and `filenamePattern`.
- `documents/print-theme.json`: print-safe color and typography tokens.
- `documents/terms.json`: versioned terms, provisional metadata and optional approved warranty content.

Shared values live in `profiles/_defaults/documents/`. Profile references must be relative, use forward slashes, contain no traversal, and resolve inside that profile. Remote/data/script URLs and unsupported schema versions are rejected.

Filename placeholders are `{quoteNumber}`, `{customerName}`, and `{profileId}`. Reserved Windows characters, control characters, repeated whitespace, trailing dots/spaces, empty values, and excessive length are sanitized.

Miami keeps prefix `MIA` and its existing provisional terms. The QA profile uses prefix `SBQ`, distinct styling/content and no Miami identity.
