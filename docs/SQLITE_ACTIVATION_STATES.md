# SQLite activation states

Every state contains `code`, ISO `timestamp`, `recoverable`, `userActionRequired`, non-PII `metadata`, and `recommendedProvider`.

| State | Meaning |
|---|---|
| `uninitialized` | No session attempt has run. |
| `sqlite_initializing` | The QA or production database is opening. |
| `migration_required` | Reserved transition for migration inspection. |
| `import_required` | Business data needs import. |
| `import_running` | The transactional importer is running. |
| `verification_running` | Critical readiness checks are running. |
| `sqlite_ready` | Normal-mode preparation passed; SQLite is only recommended. |
| `sqlite_active` | QA-only temporary recommendation passed. |
| `sqlite_failed` | Reserved controlled failure state. |
| `localstorage_fallback` | Continue safely with localStorage. |
| `blocked_incompatible_schema` | Future schema or checksum mismatch blocks activation. |

Ready requires compatible migrations, no abandoned run, matching business counts/IDs/quote numbers/totals, valid counters and settings, and no fatal conflict. Ready-with-warnings permits only documented recoverable warnings. Schema incompatibility, incomplete runs, verification mismatches, fatal conflicts, or an inaccessible database are blocked/fallback outcomes.
# Recovery states

Estados productivos añadidos: `new_install_initializing`, `recovery_required`, `restore_in_progress`, `manual_review_required` y `blocked_incompatible_schema`; el estado estable continúa siendo `sqlite_active`.

