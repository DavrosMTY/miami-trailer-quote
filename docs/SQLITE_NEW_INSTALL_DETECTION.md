# SQLite new-install detection

La decisión ocurre en Rust antes de `Database.load/open`. `new_install_allowed` exige simultáneamente: archivo ausente, manifiesto ausente, cero manifiestos de backup, sin evidencia de activación de la sesión y sin fingerprint histórico independiente. Solo ese resultado autoriza crear el archivo y aplicar migraciones.

Tras una activación correcta se escribe `installation.json` en el directorio de configuración mediante archivo temporal. Contiene versión, bandera de activación, epoch y, opcionalmente, SHA-256 del fingerprint; nunca datos de clientes, cotizaciones ni PII. Las bases QA aceptadas por nombre usan `installation-qa.json` y directorios QA.

Resultados seguros: `new_install_allowed`, `existing_database`, `restore_available`, `missing_database_blocked`, `corrupt_database` e `incompatible_schema`. Todos exponen recoverability, recomendación de provider, disponibilidad de backup, acción requerida y metadata diagnóstica limitada.
