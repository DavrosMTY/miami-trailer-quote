# SQLite provider activation

`active-persistence-provider.js` is the only runtime selector. Startup runs the activation coordinator, then installs exactly one provider. `use_sqlite` opens the production database, reapplies idempotent migrations, writes activation metadata, and exposes `type === "sqlite"`. Services resolve the selector and never import the SQLite provider directly.

Startup order is: early localStorage theme bootstrap, activation coordinator, provider selection and initialization, service availability, UI data load, app ready. Calls made while the selector is not ready fail with the controlled `provider_not_ready` code.

The activation metadata contains no customer or quote data: `active_provider`, `sqlite_activation_status`, `activated_at`, `activation_version`, `last_verified_at`, `source_fingerprint`, `fallback_reason`, and `localstorage_backup_status`.
