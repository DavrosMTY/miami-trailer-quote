# Technical Capacity: certificación manual instalada

> Release 0.3.0-qa.8 restores **New Quote** while the QA runtime banner is active. Confirm the banner does not overlap the topbar, close **View QA Status**, and verify focus returns to its opener before creating the QA Draft. The focal installed smoke does not complete this manual certification.

Esta guía certifica exclusivamente `miami-trailer` `0.3.0-qa.6`, canal `qa`. No certifica `npm dev`, `target/release` ni ejecutables de `dist`. No continúe ante una diferencia: anote `FAIL`, describa lo observado y conserve la captura.

## Preparación

1. Cierre Miami Food Trailer Quote.
2. Abra PowerShell en `C:\Development\MiamiTrailerQuote`.
3. Ejecute `npm.cmd run qa:capacity:manual:prepare`. Abra la aplicación instalada, confirme la franja **QA Manual Certification Active**, pulse **View QA Status** y luego **Prepare Historical Scenario**.
4. Copie el Session ID mostrado. Ejecute `npm.cmd run qa:capacity:manual:status`.
5. Abra `C:\Users\josea\AppData\Local\Miami Food Trailer Quote\miami-trailer-quote.exe`.
6. Use exactamente el trailer y Equipment impresos por `prepare`. Todos los clientes de prueba deben contener el Session ID. No use datos de clientes reales.

Guarde todas las capturas PNG en `dist\releases\miami-trailer\0.3.0-qa.6\qa\manual-certification\screenshots`. Para registrar resultados vuelva a PowerShell y ejecute `npm.cmd run qa:capacity:manual:result`. Elija `PASS` solo si todo coincide, `FAIL` si difiere y `SKIP` únicamente si existe una razón; FAIL/SKIP requieren observación y bloquean PASS final.

## Recorrido 1: Historical Cancel

1. Pulse **New Quote** y **Start from Scratch**. Cree un Customer cuyo identificador sea el Session ID.
2. Seleccione el Trailer y agregue el Equipment indicados por `prepare`. Guarde el Draft.
3. Active el cambio de versión técnica con la fixture QA preparada (no edite perfiles ni precios) y vuelva a abrir la cotización.
4. Debe aparecer **Historical Analysis**. Capture `01-historical-modal.png`. Anote total y número MIA.
5. Pulse **Cancel**. Verifique: total y análisis iguales, advertencia pendiente y mismo número. Capture `02-historical-cancel-result.png`.
6. Registre `historicalCancel`.

## Recorrido 2: Keep Historical y reinicio físico

1. Abra de nuevo **Historical Analysis**, pulse **Keep Historical Analysis**, compruebe su indicador y guarde. Capture `03-keep-historical.png`.
2. Vuelva a PowerShell y ejecute `npm.cmd run qa:capacity:manual:capture-before`.
3. Cierre con la **X**. Ejecute `npm.cmd run qa:capacity:manual:verify-process-closed`; debe decir `Initial process exited: PASS`.
4. Abra nuevamente el ejecutable instalado, pulse **Continue Draft** y confirme mismo Draft, mismo MIA, decisión Keep restaurada y que el modal no reaparece para esa versión.
5. Capture `04-keep-restored.png`; ejecute `npm.cmd run qa:capacity:manual:capture-after`. Registre `keepHistorical` y `keepHistoricalRestored`.

## Recorrido 3: Recalculate (otra cotización QA)

1. Cree otra cotización identificada con el Session ID. Abra **Historical Analysis** y pulse **Recalculate with Current Data**.
2. Confirme previous/current status, dominios, previous/proposed package, pricing delta, missing data y limitations. Capture `05-recalculate-preview.png`.
3. Pulse **Cancel** y compruebe que nada cambió. Reabra Recalculate y pulse **Apply Recalculated Analysis**.
4. Confirme snapshot anterior, análisis actual, Review y Ready actualizados, y mismo MIA. Capture `06-recalculate-result.png`.
5. Registre `recalculatePreview`, `recalculateCancel`, `recalculateApply` y `previousSnapshotPreserved`.

## Recorrido 4: Remove Cancel

1. En **View QA Status**, pulse **Prepare Removal Scenario**. Quite por UI el Equipment que originó la necesidad. Use **Reset Current QA Scenario** antes de repetir un escenario.
2. Debe aparecer **Capacity package may no longer be required.** Capture `07-remove-modal.png`.
3. Pulse **Cancel**. Verifique paquete, Equipment, Pricing y MIA conservados. Capture `08-remove-cancel-result.png` y registre `removeCancel`.

## Recorrido 5: Keep Package y reinicio

1. Reabra el modal, pulse **Keep Package**, compruebe paquete/precio, guarde y ejecute `capture-before`.
2. Cierre con X, ejecute `verify-process-closed`, abra un proceso nuevo y pulse **Continue Draft**.
3. Confirme Keep restaurado, capture `09-keep-package-restored.png`, ejecute `capture-after` y registre `keepPackage`/`keepPackageRestored`.

## Recorrido 6: Review Later (otra cotización QA)

1. Pulse **Review Later**; confirme warning pendiente y precio igual. Guarde y ejecute `capture-before`.
2. Cierre con X, ejecute `verify-process-closed`, abra de nuevo y pulse **Continue Draft**.
3. Confirme Review Later restaurado, capture `10-review-later-restored.png`, ejecute `capture-after` y registre `reviewLater`/`reviewLaterRestored`.

## Recorrido 7: Remove Package (otra cotización QA)

1. Abra el modal, pulse **Remove Package** y confirme explícitamente.
2. Confirme: solo paquete eliminado; Equipment del vendedor conservado; Pricing, Technical Systems, Technical Capacity y Ready reevaluados; mismo MIA; cero paquetes duplicados.
3. Capture `11-remove-package-result.png`. Vaya a Review y capture `12-final-review.png`.
4. Registre los seis resultados de eliminación y reevaluación.

## Cierre

1. Ejecute `npm.cmd run qa:capacity:manual:validate`. Cualquier evidencia faltante debe producir error.
2. Ejecute `npm.cmd run qa:capacity:manual:report`. Revise JSON y Markdown; no acepte `INCOMPLETE` o `FAIL`.
3. Ejecute primero `npm.cmd run qa:capacity:manual:cleanup -- --dry-run`; revise los conteos.
4. Ejecute `npm.cmd run qa:capacity:manual:cleanup`, escriba el Session ID exacto y conserve evidencia/reportes.
5. Ejecute otra vez `npm.cmd run qa:capacity:manual:report`. La fixture debe figurar desactivada.
