# SQLite Plugin Bootstrap Security

Date: 2026-07-18

The SQL plugin is scoped to the exact `main` window. The SQL permissions are:

- `sql:default`: allows the plugin's load, close, and select commands.
- `sql:allow-execute`: allows the create, insert, and delete statements required by the bootstrap proof.

No filesystem, shell, process, arbitrary path, remote database, or additional network permission was added. Existing CSP and scoped opener rules remain unchanged.

The INSERT uses `$1`, `$2`, and `$3` bound values. DELETE and lookup SELECT use `$1`. QA values are generated technical markers and contain no customer data or other personal data. External data is not concatenated into SQL. The table identifier and schema statement are fixed source literals.

Runtime output reports operation booleans and controlled errors only. It does not log SQL parameter values, customer data, or permanent full user paths. The QA smoke may print the resolved database path in its controlled local report.

This phase intentionally grants generic SQL execute to the `main` frontend because that is the official plugin permission boundary. Production repositories and additional schema remain out of scope and require a later security review.
