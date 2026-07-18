# SQLite Transaction Model

The SQL plugin uses a connection pool. Separate JavaScript calls for `BEGIN`, writes, and `COMMIT` can land on different connections and are not a valid transaction boundary.

Phase 3D.3 therefore adds one narrowly scoped Tauri command, `sqlite_transaction`. JavaScript collects parameterized write statements, then the Rust command obtains the already-loaded SQLite pool, begins one SQLx transaction on one connection, binds every value, executes the batch, and commits. An error drops/rolls back the transaction. It accepts only a database already loaded through the official plugin and only the compiled SQLite driver.

This boundary is used for migrations and quote parent/child create, update, delete, and duplicate writes. The counter uses one atomic SQLite `INSERT ... ON CONFLICT DO UPDATE ... RETURNING` statement, checks the quote-number unique invariant, and retries at most five times.

No filesystem, shell, process, network, or capability expansion was added. Dynamic table/column identifiers are limited to fixed source allowlists; external values are always bound.
