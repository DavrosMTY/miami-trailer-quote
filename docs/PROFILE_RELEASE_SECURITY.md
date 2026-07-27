# Profile release security

Profile ids are identifiers, never paths. Absolute paths, separators, traversal and symlinked output components are rejected. Outputs remain under `dist/releases`; deliverable paths are relative. Logs redact user-home paths and values of secret-like environment variables.

The pipeline does not access or delete AppData, SQLite databases or backups. It restores temporary generated overlays after success or failure and never deletes older releases.
