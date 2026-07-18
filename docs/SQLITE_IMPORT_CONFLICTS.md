# Conflictos y datos inválidos

Resultados controlados: `imported`, `skipped_identical`, `conflict_id`, `conflict_quote_number`, `invalid_record`, `unsupported_schema` y `warning_duplicate_contact`.

- Mismo ID y contenido equivalente: skip.
- Mismo ID y contenido distinto: conflicto, sin overwrite.
- Mismo quoteNumber con otro ID: conflicto.
- Email o teléfono repetido con ID distinto: warning; nunca merge automático.
- Campo opcional ausente: warning cuando afecta la validación.
- Fecha opcional inválida: warning y `null`.
- Customer reference ausente: se conserva el snapshot.
- ID, quoteNumber o monto crítico ausente/inválido: error de registro.
- Schema futuro: error no soportado.

Los errores/conflictos de registro no abortan los registros válidos del mismo plan; producen `completed_with_warnings`. Un error de infraestructura revierte el lote completo.

