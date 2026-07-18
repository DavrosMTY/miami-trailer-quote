# SQLite fallback policy

localStorage fallback is allowed only when the coordinator returns `keep_localstorage`, such as a genuinely unavailable SQLite runtime. The selector records `localstorage_fallback` and a reason and warns once during the session.

`block_startup` exposes no writable provider. Incompatible schema, serious verification mismatch, fatal conflict, and incomplete migration must block. `require_manual_review` likewise exposes no provider. There is no reverse import and no automatic retry in the same session.
