# Data Security

## Repository Policy

This repository should contain source code, base configuration, tests, documentation, and catalog files required for the application to run.

It should not contain real customer records, production quotes, uploaded files, generated PDFs, local databases, private keys, certificates, credentials, or installer artifacts.

## Keep Out Of Git

- Real customer records.
- Local quote data.
- Local settings containing operational or private values.
- Runtime audit logs.
- Uploaded user files.
- Generated exports.
- PDFs and client images.
- Local SQLite/database files.
- Installer outputs.
- Backups and checkpoints.
- Secrets, keys, certificates, and environment files.

## Allowed In Git

- Application source under `www/`.
- Service code under `www/services/`.
- Catalog source files required by the app under `www/data/`.
- Non-sensitive base configuration.
- Tests.
- Development scripts.
- Documentation.

## Current Local Data Files

The following files are treated as local runtime data and are ignored:

- `data/quotes.json`
- `data/settings.json`
- `data/audit-log.jsonl`

If sample data is needed later, create explicit non-sensitive fixture files under a clearly named test or sample directory.

## Desktop Local Persistence

The active desktop persistence provider is still browser-profile `localStorage`, but access is centralized behind repository files.

Preserved keys:

- `miami-trailer-quote-storage-v1`
- `miami-trailer-quote-theme-v2`
- `miami-trailer-quote-color-palette-v1`

Customer and quote records stored in `localStorage` are still local runtime data and must not be copied into Git, screenshots, logs, issues, or release artifacts.

The future SQLite database must also stay outside Git and should live in the app data directory, not inside the repository.

## GitHub Recommendation

Use a private GitHub repository. The project contains commercial catalog structure, quote logic, pricing behavior, and operational workflows that should not be public by default.

## Release Security

When desktop packaging begins, keep these outside Git and store them only in GitHub Actions secrets or a secure vault:

- Tauri updater private key.
- Code signing certificates.
- Certificate passwords.
- API tokens.
- Any production endpoint credentials.

## Review Before Push

Before pushing, run:

```powershell
git status --short --ignored
git ls-files
```

Confirm that no customer data, local databases, generated files, secrets, certificates, or installer artifacts are tracked.
