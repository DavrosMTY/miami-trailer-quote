# Quote lifecycle architecture

SQLite is the source of truth. A quote keeps a stable `id` and `quoteNumber`; guided UI state is restored from `metadata.guidedState` by the real ID. Supported states are `draft`, `ready`, `sent`, `accepted`, `rejected`, `expired`, and `archived`. Archiving is non-destructive.

Dashboard Continue Draft stores and opens the most recently updated draft's real quote ID. It is disabled with an explanation when none exists.
