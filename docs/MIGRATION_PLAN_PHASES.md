# Miami Trailer Quote Migration Plan (Phases)

## Phase 0 - Backup and Baseline (Done)
- Create full backup before any migration.
- Freeze current HTML behavior as baseline.
- Define V1 runtime with zero external dependencies.

## Phase 1 - Executable V1 (Done)
- Package current app as local executable workflow:
  - Local server (`PowerShell HttpListener`)
  - Single launch script (`START_APP_V1.cmd`)
  - Stop script (`STOP_APP_V1.cmd`)
  - Data folder for persistence (`data/quotes.json`, `data/settings.json`)
- Keep current UI and business logic from existing HTML.
- Add controlled content update flow (`APPLY_CONTENT_UPDATE.cmd`).

## Phase 2 - Data Externalization (In Progress)
- Completed in this step:
  - Externalized core SKU/price/template dataset to `www/data/catalog-data.js`
  - Externalized branch notes + inspection notes to `www/data/phase2-notes-data.js`
  - Added external branch metadata overrides in `www/data/phase2-branches.json`
  - Added external dealership rules/pricing overrides in `www/data/phase2-rules.json`
  - Added runtime loader to merge external config into app state safely
  - Added runtime schema validation guards + `VALIDATE_PHASE2.cmd` preflight check
- Pending to complete Phase 2:
  - None (Phase 2 closed)

## Phase 3 - Admin Update Pipeline (Done)
- Implemented Excel-driven update pipeline:
  - `server/Phase3-PreviewImport.ps1` -> preview and staging (no production write)
  - `server/Phase3-ApplyImport.ps1` -> apply from staged preview with backups
  - `server/Phase3-ShowAudit.ps1` -> inspect update history
  - wrappers: `PHASE3_PREVIEW_IMPORT.cmd`, `PHASE3_APPLY_IMPORT.cmd`, `PHASE3_AUDIT.cmd`
- Supports updates for:
  - Items/SKU catalog (`priceCatalog`)
  - Dealership templates (`dealershipTemplates`)
  - Inspection notes (`DEALERSHIP_INSPECTION_2026_NOTES` in `phase2-rules.json`)
- Added staging and safety controls:
  - Staging folder: `updates/staging/<stageId>/`
  - Apply backup folder: `updates/applied_backups/phase3_<timestamp>/`
  - Optional prune mode for item catalog (`-PruneMissingItems`)
- Added audit logging:
  - file: `data/audit-log.jsonl`
  - records include actor, timestamp, stage id, backup paths, and changed counts

## Phase 4 - Department Shared Mode
- Deploy to internal shared environment (LAN server or internal VM).
- Users access by URL; no local install required.
- Centralized updates (single deployment for everyone).
- Optional user roles:
  - Sales
  - Manager
  - Admin

## Phase 5 - Production Hardening
- Versioned releases
- Rollback button
- Automatic backups before each update
- Health monitoring and startup diagnostics

## Immediate Goal
Run V1 now as executable local app and keep iterating features while migration continues safely.

