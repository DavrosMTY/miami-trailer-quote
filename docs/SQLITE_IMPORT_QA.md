# QA de importación SQLite

Los fixtures de `tests/fixtures` son sintéticos (`example.invalid`) y cubren storage vacío, customer legacy, quote legacy, quote v2, mezcla, duplicados, conflictos, JSON inválido, dinero inválido, fuente parcial e importación repetida.

El smoke usa exclusivamente `sqlite:miami-trailer-quote-import-qa.sqlite3`. Valida migraciones, plan, importación, verificación, repetición sin duplicados, rollback, integridad de localStorage, provider activo localStorage, cierre, errores de consola y recursos fallidos. La limpieza se limita a IDs QA, counter 2098 y el import run QA. Nunca abre ni borra `sqlite:miami-trailer-quote.sqlite3`.

Comandos: `npm.cmd run test:sqlite-import`, `npm.cmd run app:smoke:sqlite-import:dev` y `npm.cmd run app:smoke:sqlite-import:release`.

Si el lote falla, su fila `running` se revierte junto con los datos. Se registra `failed` mediante una escritura posterior separada; si la base ya no acepta escrituras, el estado permanece disponible en memoria y el error original se propaga.
# QA mode boundary

The import smoke accepts `--qa-mode=import_only`, `active_provider`, or `fallback`. Import-only retains coverage for fingerprinting, idempotency, rollback, counters, settings, conflicts, and the separate QA database. In an activated application the global provider is expected to remain `sqlite`; the isolated importer must not change it.

