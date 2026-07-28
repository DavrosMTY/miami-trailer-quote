# Recuperación de certificación manual

Si una comprobación falla, no repita clics para ocultar el resultado. Capture la pantalla, registre FAIL con lo observado y genere el reporte.

Si la aplicación sigue abierta, ciérrela con X y repita únicamente `verify-process-closed`; el script no mata procesos. Si hay varios Drafts con el Session ID, elimine por UI únicamente el duplicado QA o termine la sesión como FAIL. No edite SQLite manualmente.

Para abandonar una sesión, ejecute `cleanup -- --dry-run`, confirme que los candidatos contienen el Session ID y después ejecute `cleanup`. La copia inicial en `database` es evidencia, no una instrucción de restauración automática. Ante sospecha de datos reales o rutas incorrectas, no confirme cleanup y solicite revisión técnica.

