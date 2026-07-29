# Quote autosave and recovery

Edits enter `Unsaved`. `Saving` begins only when the repository write starts. One write may be active per builder; edits during it are queued and flushed afterward. Change and persisted counters prevent an older completion from marking newer edits saved.

Repository confirmation sets `Saved` and `lastSavedAt`. Failure sets `Error`, retains changes and records a QA correlation ID. Clean state is deduplicated. Recovery loads the full guided state from SQLite, including quote identity, customer, trailer, equipment, pricing, and current step.
