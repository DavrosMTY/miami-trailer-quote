# Importación localStorage → SQLite

La fase 3D.4 incorpora `sqlite-localstorage-importer.js`. El servicio no está conectado a la UI ni reemplaza `persistenceProvider`: localStorage continúa siendo la fuente productiva.

Flujo: `inspectLegacyStorage()` lee las tres claves sin modificarlas; `validateImportSource()` clasifica la fuente; `createImportPlan()` consulta conflictos e idempotencia; `executeImport()` escribe el plan en un lote transaccional; `verifyImport()` compara datos agregados; `rollbackImport()` elimina solamente las filas insertadas por la ejecución actual en memoria. `getImportStatus()` expone el último estado controlado.

El fingerprint FNV-1a se calcula sobre JSON canónico del store, theme y palette. Un fingerprint completado devuelve `already_imported` sin escrituras. No existe dual-write.

Todas las consultas usan parámetros. Los reportes incluyen conteos e IDs resumidos por hash, nunca nombres, correo, teléfono, dirección ni snapshots completos.

