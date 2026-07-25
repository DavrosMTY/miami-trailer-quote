# Isolated white-label builds

```text
profile -> validation -> resolved identity -> Tauri overlay -> package -> dist/<profile>
```

Miami and `sample-brand` have distinct identifiers, executables, products, AppData roots, databases, prefixes and installers. Sample remains a fictional QA fixture.

SQLite refuses to start without an active profile database. Native backup/recovery commands compare supplied identity with the compiled Tauri identifier and reject cross-profile records.

PDF customization, updater, licensing, signing, cloud, new tables and commercial changes remain out of scope.
