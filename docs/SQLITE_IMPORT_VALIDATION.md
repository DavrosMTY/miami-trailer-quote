# Validación de importación SQLite

La inspección distingue clave ausente, valor vacío, JSON inválido, legacy, v2, parcialmente válido y versión futura. JSON ilegible, migraciones incompatibles y fallo transaccional son fatales.

La verificación posterior compara IDs importados, quote numbers, suma de `grand_total_cents`, customers, quotes, items, fees y discounts. El plan preserva counters con `MAX(counter fuente, mayor quoteNumber, counter SQLite)`. Theme y palette se copian a settings sin cambiar su lectura desde localStorage.

Los montos fuente críticos y normalizados pasan exclusivamente por `decimalToCents()`. Se rechazan valores ausentes, NaN, Infinity, cadenas malformadas y valores fuera del rango seguro. No se recalculan precios o totales.

El reporte es deliberadamente agregado y apto para logs sin PII.

