# Tauri WebView startup readiness

El puerto CDP puede anunciar un target `about:blank` antes de que la ventana principal complete la navegación. El smoke anterior además ejecutaba `Page.reload` y esperaba un timeout fijo, lo que podía amplificar la carrera.

La espera actual tiene un límite total de 60 segundos y sondea condiciones observables: target page con URL `http://tauri.localhost/`, `document.readyState === complete`, `data-persistence-ready === true` y provider SQLite inicializado. Al vencer, informa targets, URL, última condición y último error. No hay reintentos ilimitados ni se convierte un bloqueo real de persistencia en éxito.
