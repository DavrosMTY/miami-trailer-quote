(function (root) {
  'use strict';
  function keyValueRepository(db, table) {
    return {
      async get(key) { const row = (await db.select(`SELECT value_json FROM ${table} WHERE key = $1`, [key]))[0]; return row ? JSON.parse(row.value_json) : null; },
      async set(key, value) { await db.execute(`INSERT INTO ${table} (key,value_json,updated_at) VALUES ($1,$2,$3) ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json,updated_at=excluded.updated_at`, [key, JSON.stringify(value), new Date().toISOString()]); return { ok: true }; },
      async all() { return Object.fromEntries((await db.select(`SELECT key,value_json FROM ${table} ORDER BY key`)).map(row => [row.key, JSON.parse(row.value_json)])); },
      async reset() { await db.execute(`DELETE FROM ${table}`); return { ok: true }; }
    };
  }
  function createSqliteSettingsRepository(db) {
    const repo = keyValueRepository(db, 'settings');
    return { getSetting: repo.get, setSetting: repo.set, getAllSettings: repo.all, resetSettings: repo.reset };
  }
  function createSqliteMetadataRepository(db) {
    const repo = keyValueRepository(db, 'app_metadata');
    return { getMetadata: repo.get, setMetadata: repo.set, getAllMetadata: repo.all };
  }
  root.createSqliteSettingsRepository = createSqliteSettingsRepository;
  root.createSqliteMetadataRepository = createSqliteMetadataRepository;
  if (typeof module !== 'undefined' && module.exports) module.exports = { createSqliteSettingsRepository, createSqliteMetadataRepository };
})(typeof window !== 'undefined' ? window : globalThis);
