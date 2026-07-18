# Missing SQLite database recovery

Si falta la base y existe manifiesto, activación previa o backups, el proceso no abre el plugin SQL y por tanto no crea una base vacía. Con backups informa `restore_available`; sin ellos, `missing_database_blocked`. Ambos bloquean escrituras y localStorage permanece solo como respaldo de lectura, no como fallback escribible implícito.

El restore automático está deshabilitado salvo configuración explícita. La política requiere: base ausente, exactamente un backup válido, checksum correcto, `integrity_check=ok`, schema compatible y ninguna operación incompleta. Si falla cualquier condición devuelve `manual_review_required`; no borra archivos ni importa localStorage.

El restore de una base ausente omite el backup `pre_restore` porque no hay origen que preservar. Valida primero el backup y usa reemplazo temporal; una base existente conserva el restore point habitual.
