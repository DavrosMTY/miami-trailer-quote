# Async Repository Migration Plan

## Current State

The active repositories and services are synchronous because the existing UI calls them synchronously in many places.

SQLite is not implemented in this phase.

## Options

### A. Convert all methods to Promise now

Pros:

- Directly matches future SQLite/Tauri SQL APIs.

Cons:

- High blast radius across UI.
- Requires changing many render and save paths.
- Easy to create race conditions before SQLite exists.

### B. Create an async adapter temporary layer

Pros:

- Lets SQLite work start behind a stable boundary.
- Allows service-by-service migration.
- Keeps current UI stable until the async phase is explicit.

Cons:

- Temporary dual path requires discipline and tests.

### C. Maintain double sync/async interfaces long-term

Pros:

- Maximum compatibility.

Cons:

- Higher maintenance.
- Easy for callers to choose the wrong path.

## Recommendation

Use option B in the next persistence phase.

Recommended sequence:

1. Add async repository interfaces alongside the documented contracts.
2. Add async service methods with explicit names, such as `saveAsync`, only where needed.
3. Keep current sync methods until each UI route is migrated.
4. Add SQLite repository behind the async interface.
5. Remove sync write paths only after the UI and tests are fully migrated.
