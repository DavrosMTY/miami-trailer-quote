# Profile storage layout

`getStorageLayout()` resolves:

```text
appDataRoot/
|- <databaseFilename>
|- <backupsSubdirectory>/
|- <recoverySubdirectory>/installation.json
|- <logsSubdirectory>/
|- temp/
`- import/
```

Tauri `app_config_dir()` is namespaced by compile-time `appIdentifier`; this is the authoritative native root. `appDataSubdirectory` remains a validated identity label and collision key. Profile components reject absolute, drive, UNC, traversal, separator, control and Windows-reserved names.

Miami uses `com.miamitrailer.quote/miami-trailer-quote.sqlite3`; Sample uses `com.example.samplebrand.quote.qa/sample-brand-qa.sqlite3`.
