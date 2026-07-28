# Guided Equipment QA

Automated coverage validates categories, All Equipment, search/debounce/empty state, cards, add/remove, quantities, duplicate prevention, pricing service, safe cents, selected panel, favorites, recent, profile isolation, included/unavailable behavior, snapshots, summary, autosave, restoration, Advanced compatibility, security and UTF-8.

UI smoke commands:

- `npm.cmd run app:smoke:guided-equipment:dev`
- `npm.cmd run app:smoke:guided-equipment:release`
- `npm.cmd run app:smoke:guided-equipment:installed`

The smoke creates only named QA records, selects three equipment items, changes quantity, verifies Favorites and Recent, checks subtotal, restores snapshots and confirms Advanced-compatible equipment. QA records are removed after validation.

Kill/restart of one retained Draft across two independently launched processes remains a physical QA item; WebView restart and separate application-process runs validate the persistence contract automatically.
