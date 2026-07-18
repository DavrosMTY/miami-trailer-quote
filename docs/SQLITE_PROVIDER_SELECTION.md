# SQLite provider selection

Recommendations are `use_sqlite`, `keep_localstorage`, `block_startup`, and `require_manual_review`. A recommendation is advisory in this phase.

Normal startup always keeps `window.persistenceProvider.type === "localStorage"`. Neither `customerService` nor `quoteService` is rebound. There is no dual-write, SQLite-to-localStorage copy, localStorage deletion, or automatic provider setting.

The coordinator stores these `app_metadata` keys: `persistence_provider_target`, `sqlite_activation_status`, `sqlite_activation_version`, `last_successful_import_run_id`, `last_verification_at`, `source_storage_fingerprint`, `fallback_reason`, and `activation_attempt_count`. Values contain fingerprints, counts, timestamps, status, and safe IDs only—never customer data.

Three failed attempts in one session produce `require_manual_review`; there is no retry loop.
# Runtime selector

`www/services/persistence/active-persistence-provider.js` converts coordinator recommendations into `sqlite_active`, `localstorage_fallback`, `blocked`, or `manual_review_required`. Only its selected provider is exposed to services.

