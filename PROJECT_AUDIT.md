# PROJECT AUDIT - Miami Quote Builder

Fecha de auditoria: 2026-07-12

Proyecto origen:
`C:\Users\josea\OneDrive\Documentos\PROYECTO APP\THE_FUD_QUOTE_BUILDER_V1\THE_FUD_QUOTE_BUILDER_V1`

Carpeta destino para la nueva app:
`C:\Users\josea\OneDrive\Documentos\PROYECTO APP\APP COTIZADOR AUTOMATICO`

## Resumen Ejecutivo

La aplicacion existente es una app local autocontenida para Windows. No usa React, Vue, Angular, Node ni un bundler. La interfaz principal, estilos y gran parte de la logica viven dentro de un solo archivo HTML grande: `www/index.html`. Los catalogos y reglas estan parcialmente externalizados en `www/data`, mientras que la persistencia opcional se maneja con scripts PowerShell y archivos JSON en `data`.

Para convertirla en una aplicacion independiente de una nueva compania que opera solo en Miami, conviene hacer una migracion incremental. La funcionalidad principal de cotizacion se puede reutilizar, pero antes de cambiar precios o reglas debe separarse la identidad de marca, configuracion de compania, sucursal Miami, catalogo demo y textos externos en archivos centralizados.

No se recomienda reconstruir todo de inmediato. El mayor riesgo tecnico es que `index.html` mezcla UI, estilos, reglas de negocio, datos de sucursales, URLs, paletas, logica de Auto-Quote, calculos y utilidades en un solo archivo de aproximadamente 466 KB.

## Framework, Dependencias y Estructura

### Framework

- HTML, CSS y JavaScript vanilla.
- Scripts PowerShell para servidor local, healthcheck, backups, importaciones y validaciones.
- No se detecto `package.json`, dependencias npm, framework frontend ni build step.

### Dependencias externas en runtime

- Google Fonts: `fonts.googleapis.com`.
- Nominatim/OpenStreetMap para sugerencias geograficas en el buscador de sucursal.
- Google Maps para ubicaciones/direcciones.
- Enlaces operativos a Lucidchart, Epicor, ClickLease y HubSpot.

### Estructura general

- `www/index.html`: app principal, estilos, UI, logica de cotizacion, calculos, Auto-Quote, tema/paleta, floor plan y print/PDF.
- `www/dealerships_v4_1.html`: pagina de matriz/codigos de inspeccion por sucursal.
- `www/LOGOTIPO.jpg`: logo de la compania anterior.
- `www/data/catalog-data.js`: catalogo principal de SKUs, precios por sucursal y plantillas.
- `www/data/phase2-branches.json`: metadatos de sucursales, URLs, timezones y codigos.
- `www/data/phase2-rules.json`: reglas por dealership/sucursal, notas, precios especiales y overrides.
- `www/data/phase2-notes-data.js`: notas por sucursal y secciones de inspeccion.
- `www/data/app-version.js`: version visible en UI.
- `server/*.ps1`: servidor opcional, validaciones, backups, import pipeline, rollback.
- `data/quotes.json`: almacenamiento local de cotizaciones cuando se usa servidor.
- `data/settings.json`: metadata/configuracion simple.
- `data/audit-log.jsonl`: historial de importaciones Phase 3.
- `updates/`: staging y backups historicos de importaciones.

## Datos de Productos, Equipos, Precios y Sucursales

### Catalogo y precios

Archivo principal:
`www/data/catalog-data.js`

Contiene `window.QUOTE_BUILDER_DATA` con:

- `priceCatalog`: catalogo de SKUs, descripcion, categoria y precios por sucursal.
- `branchTemplates`: plantillas base de cotizacion por sucursal.
- `dealershipTemplates`: aparente duplicado/compatibilidad de plantillas por sucursal.

Conteo aproximado detectado:

- 962 SKUs en `priceCatalog`.
- 17 sucursales en `branchTemplates`.
- 102 plantillas en `branchTemplates`.
- 17 sucursales en `dealershipTemplates`.
- 102 plantillas en `dealershipTemplates`.

Sucursales detectadas:
`NAS, MEM, HOU, ATL, KCM, ORE, SAT, JAC, SNM, MIA, DEN, LSV, PHO, CLT, BTR, NWJ, DAL`.

### Sucursales y metadata

Ubicaciones:

- Embebido en `www/index.html`, alrededor de las constantes `BRANCH_CONFIG`, `BRANCH_OFFICIAL_WEBSITES`, `BRANCH_GOOGLE_MAPS_URLS`, `BRANCH_TIMEZONE_BY_CODE`, `BRANCH_LOCATION_LABELS`, `DEALERSHIP_CITY_CODE_BY_BRANCH`.
- Externalizado parcialmente en `www/data/phase2-branches.json`.

Para la nueva app solo debe sobrevivir Miami, pero en una primera etapa conviene filtrar visualmente y centralizar, no borrar todavia toda la logica multi-sucursal.

### Reglas y notas

Ubicaciones:

- `www/index.html`: reglas default embebidas (`DEALERSHIP_RULES`, `DEALERSHIP_RTG`, precios especiales Nashville/Denver, mapas de tanques, etc.).
- `www/data/phase2-rules.json`: overrides externos.
- `www/data/phase2-notes-data.js`: notas por seccion/sucursal.
- `www/dealerships_v4_1.html`: matriz visual de inspeccion.

## Componentes y Paginas Principales

Aunque no hay componentes separados como archivos, dentro de `index.html` se identifican estas areas funcionales:

- Home hub con logo, accesos rapidos, Auto-Quote y cotizaciones por sucursal.
- Modal de seleccion de sucursal/tamano/modelo.
- Topbar con marca, estado, reloj de sucursal, botones de print/PDF, tema, paleta y configuracion.
- Sidebar de seleccion de sucursal, tamano, datos de cliente/vendedor y notas de sucursal.
- Area de cotizacion imprimible (`quoteArea`).
- Lista de items y fees.
- Modal de configuracion de impuestos, finance fee, notas, promo, price overrides y catalogo.
- Modales de cambio de SKU, cambio de tamano/electric/gas, extra slots.
- Auto-Quote Generator.
- Selector de menu/comida para Auto-Quote.
- Calculadora rapida de earnings/ROI.
- Floor plan generator/exportador SVG/PNG.
- Pagina separada `dealerships_v4_1.html` para inspeccion/matriz de dealerships.

## Logica de Calculo de Cotizaciones

Funcion principal:
`calcTotals()` en `www/index.html`.

Formula actual:

1. Recalcula/sincroniza algunas lineas, por ejemplo gas kit segun componentes.
2. Lee `taxRate` y `financeFee` desde inputs de configuracion o desde `BRANCH_CONFIG`.
3. Suma items activos no-select:
   `subtotal += precio efectivo * cantidad`.
4. Suma fees activos desde `liveFees`.
5. Agrega `financeFee` a fees.
6. Calcula tax:
   `(subtotal + fees) * taxRate / 100`.
7. Calcula total:
   `subtotal + fees + tax`.
8. Actualiza UI: subtotal, fees, tax, total, header total y nota.

La logica de precio efectivo permite overrides por item:

- Precio base: `item.price`.
- Override: `item._priceOverride`.
- Estado activo/inactivo: `item._active`.
- Cantidad: `item.qty`.

Logica adicional que afecta cotizaciones:

- `loadTemplate(branch, idx)`: carga plantillas, fees y aplica reglas.
- `applyDealershipRules(branch, tplTitle)`: reglas por sucursal/dealership.
- Funciones `sync*ItemsForBranch`: normalizan tanques, brakes, gas cage, vent hood, windows, fire suppression, wrapping y sinks.
- `applyEconomicoModeToCurrentQuote` y `applyRegularModeToCurrentQuote`: cambian modelo regular/economico.
- `applyAutoQuote`: carga plantilla base, ajusta lineas core y rellena equipos extra segun concepto de comida.
- `applySmartVentHoodSizing`: ajusta vent hood por equipos.
- Reglas especiales Denver/Nashville y compatibilidad con codigos antiguos.

No se modificaron precios ni logica de calculo durante esta auditoria.

## Sistema de Almacenamiento

Hay dos tipos de almacenamiento:

### LocalStorage del navegador

Usado para:

- Tema: key `fud-theme`.
- Paleta: key `fud-color-palette-v1`.

Los overrides de precios/configuracion viven en memoria (`overrideStore`) y se pueden exportar como `fud-config.json`, pero no se persisten automaticamente en archivo desde file mode.

### Archivos JSON con servidor opcional

Servidor:
`server/QuoteBuilderServer.ps1`

Endpoints:

- `GET /api/health`
- `GET /api/quotes`
- `POST /api/quotes`
- `GET /api/settings`
- `POST /api/settings`

Archivos:

- `data/quotes.json`
- `data/settings.json`
- `data/server.pid`

Observacion: en `index.html` no se encontro uso directo de `/api/quotes` para guardar cotizaciones desde la UI actual. La API existe, pero parece no estar integrada al flujo principal de guardado.

## Generacion de PDF o Impresion

No se encontro libreria PDF dedicada como jsPDF/html2pdf.

El flujo actual usa:

- CSS `@media print` en `www/index.html`.
- Botones con `window.print()`.
- Area imprimible `#quoteArea`.

Exportacion adicional:

- Floor plan a SVG/PNG mediante Blob, canvas y descarga local.

## Referencias a la Compania Anterior

Referencias principales:

- Nombre en `<title>`: `The FUD Trailer - Quote Builder`.
- Logo: `www/LOGOTIPO.jpg`.
- Textos visibles:
  - `THE FUD TRAILER`
  - `The FUD Trailer`
  - `Quote Builder Hub`
  - `Quote Builder Pro`
  - `Herramienta Rapida - The FUD Trailer`
- Alt text:
  - `FUD Logo`
  - `The FUD Trailer Logo`
- Paleta default:
  - `#c1121f`
  - `#e5383b`
  - preset `FUD Red (Current)`
- LocalStorage:
  - `fud-theme`
  - `fud-color-palette-v1`
- Archivo de exportacion:
  - `fud-config.json`
- Export floor plan:
  - `FUD_${ft}ft_Layout.svg`
  - `FUD_${ft}ft_Layout.png`
- URLs:
  - `https://thefudtrailer.com/`
  - paginas por sucursal `thefudtrailer.com/...`
  - Google Maps queries con `The Fud Trailer`.
- Scripts/instaladores:
  - `THE_FUD_QUOTE_BUILDER_V1`
  - task `THE_FUD_QUOTE_BUILDER_DAILY_BACKUP`
- Historial:
  - rutas antiguas en `data/audit-log.jsonl`, incluyendo `C:\Users\PRISCILA\Documents\QUOTE BUILDER\APP_V1_EXECUTABLE`.

Referencias operativas externas que deben revisarse para la nueva compania:

- Lucidchart.
- Epicor.
- ClickLease.
- HubSpot.
- Google Maps custom map.

## Pruebas Ejecutadas

### Validacion Phase 2

Comando:
`VALIDATE_PHASE2.cmd`

Resultado:
`PHASE2 VALIDATION: OK`

### HealthCheck

Comando:
`powershell -NoProfile -ExecutionPolicy Bypass -File server\HealthCheck.ps1`

Resultado:
`HEALTHCHECK: OK`

### Prueba de servidor opcional

Se intento levantar `server/QuoteBuilderServer.ps1` en puertos alternos sin abrir navegador.

Resultados:

- Ejecucion directa con `Start-Process` fallo por un problema del entorno PowerShell: `Ya se ha agregado el elemento. Clave en el diccionario: 'Path'`.
- Ejecucion via `Start-Job` sin bypass fue bloqueada por ExecutionPolicy.
- Ejecucion via `Start-Job` con `powershell.exe -ExecutionPolicy Bypass` fallo al crear `System.Net.HttpListener`:
  `Operacion no permitida en esta plataforma`.

Conclusion:

- El modo recomendado de la app es file mode (`START_APP_V1.cmd` abre `www/index.html`).
- La validacion de datos y healthcheck pasan.
- El servidor opcional necesita verificarse en el entorno final de usuario, fuera de las limitaciones de esta sesion, o reemplazarse por una capa de storage mas simple si la nueva app necesita persistencia confiable.

## Riesgos Encontrados

- `index.html` concentra demasiadas responsabilidades: UI, estilos, datos default, reglas, calculo, Auto-Quote, geolocalizacion, print y floor plan.
- Hay duplicacion entre datos embebidos en `index.html` y archivos externos de `www/data`.
- La app es multi-sucursal por diseno; para Miami-only hay que filtrar sin romper funciones que asumen multiples sucursales.
- Hay referencias de marca FUD en UI, nombres de archivos, localStorage, descargas, scripts, URLs, mapas, notas y datos de catalogo.
- El catalogo incluye precios por muchas sucursales; si se modifica sin centralizar primero, es facil alterar precios/logica por accidente.
- La persistencia real de cotizaciones no parece conectada al flujo principal de UI en file mode.
- El servidor opcional depende de `System.Net.HttpListener`, que fallo en esta sesion.
- `phase2-notes-data.js` contiene sintaxis/estructura peculiar: se carga como script, no como JSON puro. Debe tocarse con cuidado.
- `updates/` contiene backups y staging historico; puede aumentar peso y arrastrar datos viejos de la empresa anterior.
- La pagina de inspecciones `dealerships_v4_1.html` contiene una matriz multi-sucursal que no encaja con Miami-only salvo como referencia temporal.

## Funcionalidades Reutilizables

Conviene conservar temporalmente:

- Motor de cotizacion: carga de plantillas, items, fees, cantidades, overrides y totales.
- Catalogo demo y plantillas Miami como base provisional.
- Print/PDF con CSS `@media print`.
- Modal de configuracion de tax/finance/note/promo.
- Selector y cambio de items/SKUs.
- Auto-Quote como funcionalidad opcional, despues de filtrar Miami.
- Floor plan generator si la nueva compania lo necesita.
- HealthCheck y validadores, adaptados al nuevo set de datos.
- Backup/import pipeline solo si se seguira actualizando catalogo por Excel.

## Codigo a Modificar para App Independiente

Prioridad alta:

- `www/index.html`
  - Extraer identidad visual, textos de compania, enlaces y paleta.
  - Filtrar UI a Miami-only.
  - Separar configuracion de compania/sucursal de reglas y UI.
  - Renombrar keys de localStorage.
  - Revisar `openMainWebsite`, `openOfficialWebsite`, `openBranchLocation`.
  - Revisar `branchData`, `BRANCH_COORDS`, `NEAREST_BRANCH_STATE_MAP`, `BRANCHES_MAP_URL`.
- `www/data/phase2-branches.json`
  - Convertir a una sola sucursal Miami con metadata demo de nueva compania.
- `www/data/catalog-data.js`
  - Crear version demo centralizada con precios Miami y plantillas Miami, sin alterar logica todavia.
- `www/data/phase2-rules.json`
  - Reducir/centralizar reglas Miami demo.
- `www/data/phase2-notes-data.js`
  - Reducir notas a Miami demo o mover a formato mas limpio.
- `www/LOGOTIPO.jpg`
  - Reemplazar por asset nuevo.
- `README.md`, `GUIA_INSTALACION_Y_USO.md`, `.cmd`
  - Renombrar app, rutas, tareas, instrucciones.

Prioridad media:

- `server/QuoteBuilderServer.ps1`
  - Renombrar app/version.
  - Verificar `HttpListener`.
  - Decidir si se mantiene servidor opcional o storage alternativo.
- `server/HealthCheck.ps1`
  - Validar nueva estructura centralizada.
- `server/Validate-Phase2Config.ps1`
  - Ajustar validaciones si se cambia esquema.
- `www/dealerships_v4_1.html`
  - Reemplazar por una pagina Miami-only o eliminar en etapa posterior.

Prioridad baja / revisar antes de migrar:

- `updates/`
  - No usar como fuente principal para la nueva app.
  - Conservar solo si se requiere historial de importaciones.
- `data/audit-log.jsonl`
  - No migrar a produccion nueva salvo que se necesite trazabilidad historica.

## Conservar, Modificar o Reemplazar

### Conservar por ahora

- `www/index.html`, como base funcional.
- `www/data/catalog-data.js`, como datos demo temporales.
- `server/HealthCheck.ps1`.
- `server/Validate-Phase2Config.ps1`.
- `README.md`, solo como referencia mientras se reescribe.
- `data/quotes.json` y `data/settings.json`, reiniciados para la nueva app en etapa posterior.

### Modificar

- `www/index.html`.
- `www/data/phase2-branches.json`.
- `www/data/phase2-rules.json`.
- `www/data/phase2-notes-data.js`.
- `www/data/app-version.js`.
- `server/QuoteBuilderServer.ps1`.
- `START_APP_V1.cmd`, `STOP_APP_V1.cmd`, `HEALTHCHECK_APP_V1.cmd`, instalador y scripts relacionados.
- `README.md`, `GUIA_INSTALACION_Y_USO.md`.

### Reemplazar

- `www/LOGOTIPO.jpg`.
- Textos, colores y enlaces FUD.
- `www/dealerships_v4_1.html`, si la nueva app no necesita matriz multi-sucursal.
- Nombres de exportacion `fud-config.json` y `FUD_*_Layout`.
- Tareas programadas con nombre `THE_FUD_QUOTE_BUILDER_DAILY_BACKUP`.

### No migrar a la app final salvo necesidad explicita

- `updates/daily_backups`.
- `updates/applied_backups`.
- `updates/staging`.
- `data/audit-log.jsonl` con rutas/personas historicas.

## Plan de Migracion Recomendado

### Etapa 0 - Congelar y copiar base

Objetivo:
Crear una copia de trabajo en `APP COTIZADOR AUTOMATICO` sin modificar la fuente.

Acciones:

- Copiar la app origen completa.
- Excluir o archivar backups historicos si el peso molesta, pero no borrar todavia en la fuente.
- Confirmar que file mode abre.
- Confirmar Phase 2 validation y HealthCheck en la copia.

### Etapa 1 - Centralizar configuracion sin cambiar calculos

Objetivo:
Crear una capa clara de configuracion para nueva compania y Miami-only, manteniendo precios/logica.

Acciones:

- Crear archivos tipo:
  - `www/data/company-config.js`
  - `www/data/miami-demo-data.js` o equivalente
- Mover/duplicar ahi:
  - Nombre de app.
  - Nombre de compania.
  - Logo.
  - Colores.
  - URLs.
  - Sucursal Miami.
  - Timezone.
  - Textos de print.
  - Nombres de exportacion.
- Conectar `index.html` a esa configuracion.
- Renombrar keys de localStorage.
- No tocar formulas ni precios.

### Etapa 2 - Miami-only visual

Objetivo:
Que la UI opere como app de una sola compania/sucursal.

Acciones:

- Ocultar o eliminar del flujo visible el selector multi-sucursal.
- Default branch = `MIA`.
- Mantener plantillas Miami.
- Ajustar buscador de sucursal y mapas para que no recomienden otras ciudades.
- Dejar rutas antiguas inaccesibles desde UI, sin borrar logica todavia.

### Etapa 3 - Nueva identidad visual e interfaz diferenciada

Objetivo:
Separar visualmente la nueva app de The FUD Trailer.

Acciones:

- Reemplazar logo.
- Cambiar paleta default.
- Redisenar home/topbar/sidebar/quote area con layout diferente.
- Actualizar textos visibles y print.
- Mantener flujo de cotizacion estable.

### Etapa 4 - Datos demo centralizados

Objetivo:
Preparar reemplazo futuro de precios/equipos sin buscar en multiples archivos.

Acciones:

- Crear catalogo demo Miami-only basado en datos existentes.
- Documentar estructura de SKUs/precios/plantillas.
- Reducir datos multi-sucursal cuando ya se confirme que no se necesitan.
- Mantener una copia de los datos originales como referencia, no como runtime principal.

### Etapa 5 - Persistencia y exportaciones

Objetivo:
Definir como se guardaran cotizaciones reales.

Acciones:

- Decidir entre file mode sin guardado, servidor local PowerShell, export JSON/PDF, o una app web con backend.
- Si se conserva PowerShell, resolver `HttpListener` en entorno final.
- Integrar guardado real desde UI si se requiere historial de cotizaciones.

### Etapa 6 - Limpieza final

Objetivo:
Eliminar dependencias y referencias de la compania anterior.

Acciones:

- Quitar sucursales no Miami.
- Quitar enlaces FUD y herramientas no usadas.
- Reescribir README/instalador.
- Eliminar backups historicos no necesarios.
- Validar print, cotizacion, Auto-Quote y datos demo.

## Primera Etapa de Implementacion Recomendada

La primera etapa debe ser:

**Etapa 0 + Etapa 1 minima: copiar la app a `APP COTIZADOR AUTOMATICO` y crear una configuracion centralizada de compania/Miami sin cambiar precios ni formulas.**

Razon:

- Reduce el riesgo de romper calculos.
- Permite cambiar identidad visual y sucursal despues con menos busqueda manual.
- Mantiene la app funcionando mientras se reemplazan datos definitivos.
- Evita mezclar rebranding, filtrado Miami-only y cambios de catalogo en una sola intervencion.

Primer paquete de cambios sugerido:

1. Copiar estructura base a destino.
2. Crear `www/data/company-config.js`.
3. Cargarlo antes del script principal.
4. Usar esa configuracion para nombre, logo, colores, URLs, timezone y sucursal default.
5. Cambiar solo textos/keys controlados por config.
6. Ejecutar `VALIDATE_PHASE2.cmd` y `HealthCheck.ps1`.

