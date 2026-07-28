# Evidencia de certificación manual

Cada sesión usa un Session ID no reutilizable. `prepare` registra identidad, hashes, SQLite y fixture. `capture-before` y `capture-after` observan el único Draft que contiene ese ID; fallan ante cero o varios candidatos. `verify-process-closed` no recarga ni mata procesos.

La evidencia válida incluye los doce PNG nombrados en la guía, `process-before.json`, `process-closed.json`, `process-after.json`, `quote-before.json`, `quote-after.json`, copias SQLite con `integrity_check=ok`, resultados introducidos por el operador y ambos reportes. Un PNG debe estar dentro de `screenshots`, no ser enlace, tener firma PNG y tamaño entre 8 bytes y 20 MiB.

`validate` nunca convierte observaciones en PASS. Null, FAIL, SKIP, PID repetido, ruta distinta, Draft/MIA distintos, fixture manipulada o evidencia ausente producen salida distinta de cero. `report` solo usa `PASS`, `FAIL` o `INCOMPLETE`.
# Multi-Draft persistence evidence (qa.10)

Record both quote IDs/numbers, shared customer ID, restart PIDs, session linkage,
Removal Scenario read-back, browser console failures, resource failures, CSP
violations, unhandled rejections, SQLite integrity, and session-limited cleanup.

Record marker and quote read-back, consistency errors, initial/new PID, same Draft and quote number, modal visibility, reset/removal persistence, browser errors, resource failures, CSP violations, and cleanup. A visual “prepared” label without matching SQLite state is a failure. Do not report the full operator certification as PASS.
