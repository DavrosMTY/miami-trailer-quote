# Profile-driven commercial catalog

The active profile embeds validated catalog, pricing and rules documents at build time. UI code reads the catalog, pricing and business-rules services; it does not fetch profile paths.

Miami's structured provisional catalog was migrated deterministically from `www/data/provisional-catalog.js` without changing any price or text. The large legacy `catalog-data.js` remains a compatibility adapter for the existing Quote Builder and is a documented later migration.
