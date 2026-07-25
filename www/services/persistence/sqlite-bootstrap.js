(function (root) {
  'use strict';

  const DATABASE_URL = root.appProfile?.databaseFilename ? `sqlite:${root.appProfile.databaseFilename}` : null;
  const TABLE_NAME = 'mtq_sqlite_bootstrap_check';
  let openDatabase = null;

  function isTauriRuntime() {
    return Boolean(root && root.__TAURI__ && root.__TAURI__.core && typeof root.__TAURI__.core.invoke === 'function');
  }

  function controlledUnavailableResult() {
    return {
      ok: false,
      skipped: true,
      reason: 'not-tauri-runtime',
      databaseUrl: DATABASE_URL,
      providerType: root.persistenceProvider?.type || null
    };
  }

  async function invoke(command, payload) {
    if (!isTauriRuntime()) throw new Error('SQLite bootstrap is only available in the Tauri runtime.');
    return root.__TAURI__.core.invoke(command, payload);
  }

  async function openBootstrapDatabase() {
    if (!isTauriRuntime()) return controlledUnavailableResult();
    if (!DATABASE_URL) throw new Error('Active profile databaseFilename is missing.');
    const path = await invoke('plugin:sql|load', { db: DATABASE_URL });
    openDatabase = { path };
    return { ok: true, opened: true, databaseUrl: DATABASE_URL };
  }

  async function closeBootstrapDatabase() {
    if (!isTauriRuntime()) return controlledUnavailableResult();
    if (!openDatabase) return { ok: true, closed: true, alreadyClosed: true };
    const path = openDatabase.path;
    const closed = await invoke('plugin:sql|close', { db: path });
    openDatabase = null;
    return { ok: Boolean(closed), closed: Boolean(closed) };
  }

  async function runBootstrapCheck() {
    if (!isTauriRuntime()) return controlledUnavailableResult();

    const qaId = Date.now();
    const qaValue = `sqlite-bootstrap-qa-${qaId}`;
    const result = {
      ok: false,
      runtimeDetected: true,
      databaseUrl: DATABASE_URL,
      providerType: root.persistenceProvider?.type || null,
      opened: false,
      tableCreated: false,
      inserted: false,
      selected: false,
      deleted: false,
      deletionConfirmed: false,
      closed: false
    };

    try {
      const opened = await openBootstrapDatabase();
      result.opened = opened.opened === true;
      const db = openDatabase.path;
      await invoke('plugin:sql|execute', {
        db,
        query: `CREATE TABLE IF NOT EXISTS ${TABLE_NAME} (id INTEGER PRIMARY KEY, value TEXT NOT NULL, created_at TEXT NOT NULL)`,
        values: []
      });
      result.tableCreated = true;
      const insert = await invoke('plugin:sql|execute', {
        db,
        query: `INSERT INTO ${TABLE_NAME} (id, value, created_at) VALUES ($1, $2, $3)`,
        values: [qaId, qaValue, new Date().toISOString()]
      });
      result.inserted = Array.isArray(insert) && insert[0] === 1;
      const rows = await invoke('plugin:sql|select', {
        db,
        query: `SELECT id, value FROM ${TABLE_NAME} WHERE id = $1`,
        values: [qaId]
      });
      result.selected = rows.length === 1 && rows[0].id === qaId && rows[0].value === qaValue;
      const deletion = await invoke('plugin:sql|execute', {
        db,
        query: `DELETE FROM ${TABLE_NAME} WHERE id = $1`,
        values: [qaId]
      });
      result.deleted = Array.isArray(deletion) && deletion[0] === 1;
      const remaining = await invoke('plugin:sql|select', {
        db,
        query: `SELECT id FROM ${TABLE_NAME} WHERE id = $1`,
        values: [qaId]
      });
      result.deletionConfirmed = remaining.length === 0;
      result.ok = result.opened && result.tableCreated && result.inserted && result.selected && result.deleted && result.deletionConfirmed;
      return result;
    } catch (error) {
      result.error = error instanceof Error ? error.message : String(error);
      return result;
    } finally {
      try {
        const closeResult = await closeBootstrapDatabase();
        result.closed = closeResult.closed === true;
        result.ok = result.ok && result.closed;
      } catch (error) {
        result.closeError = error instanceof Error ? error.message : String(error);
        result.ok = false;
      }
    }
  }

  const api = Object.freeze({
    DATABASE_URL,
    TABLE_NAME,
    isTauriRuntime,
    openBootstrapDatabase,
    runBootstrapCheck,
    closeBootstrapDatabase
  });

  root.sqliteBootstrap = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
