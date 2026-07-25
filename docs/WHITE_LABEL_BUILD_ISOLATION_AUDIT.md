# White-label build isolation audit

| Value | Previous source | Classification | Resolution |
|---|---|---|---|
| Product/window name | profile plus Tauri defaults | compile-time identity | generated overlay |
| Tauri identifier | profile | compile-time identity | validated overlay |
| Executable | Cargo package | unsafe hardcode | profile `mainBinaryName` |
| NSIS display/shortcut/uninstall | product name | installer metadata | unique profile product |
| Installer filename | Tauri output | installer metadata | deterministic profile copy |
| Database | profile plus Miami fallbacks | storage location | required active profile |
| AppData | Tauri `app_config_dir` | storage location | compile-time identifier namespace |
| Backups/recovery | inferred QA names | backup/recovery location | validated profile identity |
| Restore staging/rollback | beside active DB | storage location | identifier-specific root |
| Logs/temp/import | dispersed or absent | storage location | `getStorageLayout()` |
| QA SQLite names | Miami-prefixed | unsafe hardcode | neutral technical names |
| Catalog/pricing/rules | resolved profile | runtime setting | unchanged |
| Migrations/table names | source constants | shared technical constant | unchanged |

The unsafe hardcodes were the Rust recovery allowlist, Miami backup filename prefix, runtime database fallbacks, and Cargo-derived executable name. Tauri/NSIS derives registry and shortcut identity from the unique identifier and product.
