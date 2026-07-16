# Git Recovery Report

## Summary

The original project folder is:

`C:\Users\josea\OneDrive\Documentos\PROYECTO APP`

The main application audited for the clean repository is:

`C:\Users\josea\OneDrive\Documentos\PROYECTO APP\APP COTIZADOR AUTOMATICO`

The safe backup copy is:

`C:\Development\MiamiTrailerQuote_SourceBackup_20260716`

The clean working repository is:

`C:\Development\MiamiTrailerQuote`

## Problem Found

The original `.git` entry under the OneDrive project root is a directory reparse point managed by Microsoft/OneDrive. It is empty from the local filesystem view and does not contain the required Git repository files such as `HEAD`, `config`, `objects`, `refs`, `index`, or `packed-refs`.

Because of that, Git reports:

`fatal: not a git repository (or any of the parent directories): .git`

## Commands Audited

- `git --version`: Git is installed.
- `git rev-parse --show-toplevel`: failed because the original folder is not a valid repository.
- `git status`: failed for the same reason.
- `git branch --show-current`: failed for the same reason.
- `git remote -v`: failed for the same reason.
- `git log --oneline -10`: failed for the same reason.
- `Get-Item .git -Force`: reported `ReadOnly, Directory, Archive, ReparsePoint`.
- `Get-ChildItem .git -Force`: returned no repository contents.
- Recursive search found no other `.git` directories or `.git` pointer files inside the project tree.

## Strategy Used

The safest strategy was option C: create a clean copy outside OneDrive and initialize a new repository there.

Repairing the current `.git` was not viable because no local Git metadata was available to repair. Cloning from a remote was not possible because no remote configuration was recoverable from the broken `.git` entry.

The original OneDrive project was not moved or deleted.

## History Recovery

No Git history could be recovered from the local copy. The new repository starts with a clean baseline commit.

Baseline commit message:

`chore: establish clean project baseline`

Use `git log --oneline -1` in the working repository to see the current commit hash.

Current branch:

`main`

Local commit identity used for this repository only:

`josea <josea@local.invalid>`

Replace this local identity with the correct GitHub name/email before publishing if needed.

## Files Included

The clean repository includes the main application source:

- `www/`
- `www/services/`
- `www/data/` source catalog and base configuration files
- `server/` development and legacy local server scripts
- `tests/`
- `docs/`
- root documentation and helper `.cmd` scripts

Catalog source files are intentionally included because the app needs them to run.

## Files Excluded

The `.gitignore` excludes runtime data, generated artifacts, local customer data, logs, backups, package outputs, secrets, local databases, uploads, exports, and installers.

Important ignored examples:

- `data/quotes.json`
- `data/settings.json`
- `data/audit-log.jsonl`
- `updates/applied_backups/`
- `updates/daily_backups/`
- `updates/staging/`
- `checkpoints/`
- `*.zip`
- `*.msi`
- `*.exe`
- `*.pem`, `*.key`, `*.pfx`, `*.p12`, `*.cer`
- `.env` and `.env.*`

## GitHub Manual Steps

Recommended private repository name:

`miami-trailer-quote`

After creating the private GitHub repository manually, run:

```powershell
git remote add origin https://github.com/YOUR_ORG_OR_USER/miami-trailer-quote.git
git remote -v
git push -u origin main
```

Recommended branch protection for `main`:

- Require pull request before merge.
- Require status checks before merge once CI exists.
- Block force pushes.
- Block deletion.
- Require signed commits later if signing is adopted.

## Before First Push

Review:

- `git status --short --ignored`
- `git ls-files`
- `git log --oneline -1`
- The ignored local data under `data/`
- Any client/customer files accidentally added outside ignored paths

## Pending Risks

- The original OneDrive `.git` reparse point remains broken and should not be used as the production repository.
- The new repository has no historical commits because the old metadata was unavailable.
- Local customer/quote data exists in the working folder but is ignored; confirm before any future push.
- Future Tauri signing keys, updater keys, certificates, and `.env` files must never be committed.
