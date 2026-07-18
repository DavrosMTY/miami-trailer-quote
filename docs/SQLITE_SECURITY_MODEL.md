# SQLite Security Model

Date: 2026-07-18  
Phase 3D.2 bootstrap implemented; production SQLite persistence is not implemented.

## Expected plugin and scope

The official Tauri 2 SQL plugin is installed at 2.4.0 for JS and Rust, with Rust feature `sqlite` only. It is scoped to `main` and the fixed logical URL `sqlite:miami-trailer-quote.sqlite3`. The installed schema confirms `sql:default` for load/close/select and `sql:allow-execute` for the technical create/insert/delete proof.

Required capability is limited to:

- open/connect to the fixed `miami-trailer-quote.db` SQLite database;
- execute embedded schema migrations and parameterized insert/update/delete statements;
- select/query application tables;
- close the connection.

Do not grant full filesystem access, arbitrary paths/databases, shell, commands, process execution, extra network access, or remote database drivers. Backup filesystem permissions, if later required, must be separately scoped to the application's own data/backup directory and reviewed in phase 3D.6.

## Query rules

- Every user/customer value is a bound parameter; never concatenate SQL.
- Dynamic sort/filter fields come from fixed allowlists mapped to literal SQL fragments.
- Table/column names and migration SQL are embedded trusted assets with checksums, never user input.
- Prefer repository methods over exposing a generic `execute(sql)` path to UI code.
- Use transactions for counters, multi-table quote writes, import, and migrations.
- Enable foreign keys, define a busy timeout, and select a reviewed journal/synchronous policy.
- Limit result sizes and paginate list/search queries.

## Customer data handling

The database and backups contain personally identifiable information: names, business names, email, phone, address, notes, quote contents, pricing, financing, and delivery details. Apply least privilege, current-user application-data storage, no automatic upload, and documented retention. SQLite is not encryption at rest by itself; if device-loss confidentiality is a requirement, approve Windows disk encryption guidance or a separately assessed encrypted SQLite solution.

## Logging and errors

Logs may include controlled error code, operation, table/entity type, schema/import version, duration, counts, and hashed opaque ID. Logs must exclude SQL parameter values, raw queries containing values, names, emails, phones, addresses, notes, terms, financing payloads, quote JSON, LocalStorage snapshots, and full user paths. User-facing errors should be actionable but not expose database internals.

## Threats and controls

| Threat | Primary control |
| --- | --- |
| SQL injection | parameter binding and identifier allowlists |
| Arbitrary database/file access | fixed app-data URL and narrow Tauri capability |
| Corrupt/tampered migration | embedded manifest and checksums |
| Cross-window privilege | grant SQL only to `main` |
| PII leakage in diagnostics | structured redaction and hashed references |
| Divergent stores | single writer provider; no permanent dual-write |
| Malicious/corrupt import JSON | size limits, parse/shape validation, transaction, backup |
| Database replacement/downgrade | database ID, schema compatibility, migration checksums |

## Implementation approval checklist

- Confirm official plugin/version and generated permission names.
- Demonstrate capability rejects arbitrary DB paths and non-main windows.
- Review all SQL for parameterization and dynamic identifier allowlists.
- Verify CSP/network permissions are unchanged unless separately justified.
- Confirm backup permission scope before adding filesystem support.
- Run dependency/security audit and installed-app permission smoke test.
