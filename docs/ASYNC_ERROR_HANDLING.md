# Async Error Handling

Date: 2026-07-17

## Principle

Async persistence errors must fail visibly to the caller while avoiding customer data leakage in logs.

The app should prefer controlled result objects for expected validation or repository failures, and thrown errors only for unexpected runtime failures.

## UI Handling

The UI uses a shared async error path for persistence failures. User-facing messages should be concise and should not expose raw stored records.

Write actions should:

- disable the triggering control while the operation is in flight
- restore the control in `finally`
- avoid duplicate save submissions
- report the operation context to the console for diagnostics

## Repository Handling

The LocalStorage repository keeps the existing controlled error codes:

- `STORAGE_UNAVAILABLE`
- `QUOTA_EXCEEDED`
- `INVALID_JSON`
- `RECORD_NOT_FOUND`
- `DUPLICATE_ID`
- `INVALID_RECORD`
- `FAILED_SAVE`
- `FAILED_UPDATE`
- `FAILED_DELETE`

The async adapter preserves those result objects and converts thrown synchronous exceptions into rejected Promises.

## Invalid JSON

Invalid JSON behavior remains unchanged:

- The app does not crash.
- The raw invalid value is not overwritten during read.
- A controlled blank state is returned for the session.
- Logs avoid dumping customer or quote payloads.

## Remaining Risk

Some UI event handlers call async render functions from inline or event callback contexts. The current happy path is covered by tests and smoke checks, but future work should add a small app-level async action wrapper for consistent error display across all routes.
