# SQLite Repository QA

Date: 2026-07-18

The Node suite passes 85 checks: the prior 64 plus 21 migration, money, schema, repository, counter, provider-isolation, security, QA-database, and published/embedded migration parity checks.

The repository smoke uses only `sqlite:miami-trailer-quote-repositories-qa.sqlite3`; it never opens or deletes the production database. Each run clears stale rows with the fixed QA ID prefix and QA counter year 2099, then cleans its created customer, quotes, children, counter, and rollback marker. The empty migrated QA database remains available for repeatable testing.

| Validation | Result |
| --- | --- |
| Tests | 85 passed |
| General dev smoke | Passed |
| Bootstrap dev smoke | Passed |
| Repository dev smoke | Passed |
| Release/NSIS build | Passed |
| General release smoke | Passed |
| Bootstrap release smoke | Passed |
| Repository release smoke | Passed |
| Console errors | 0 |
| Failed resources | 0 |

Runtime coverage includes migrations 1/2, customer CRUD/search, quote create/read/update/delete, one item/fee/discount, duplicate quote, `MIA-2099-0001` counter allocation, snapshot preservation, transaction rollback, child cascade, QA cleanup, close, and confirmation that the active provider remains `localStorage`.
