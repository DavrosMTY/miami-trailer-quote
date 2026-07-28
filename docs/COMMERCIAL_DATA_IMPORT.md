# Commercial Data Import

Normalized CSV/JSON lives under `imports/commercial-data/{equipment,trailers,packages,services,prices,sources,staging,reports}`. Excel is intentionally unsupported and must first be converted outside the application.

Commands include `commercial-data:template`, `validate`, `preview`, `import`, `rollback`, `coverage`, `conflicts`, and `export-review`.

Imports are size/row limited, profile-scoped, validated before atomic writes, backed up, and reported with SHA-256. Empty cells stay null. CSV exports neutralize formula prefixes.
