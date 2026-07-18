(function (root) {
  'use strict';
  function isTauri() { return Boolean(root.__TAURI__?.core?.invoke); }
  function createSqliteDatabase(databaseUrl) {
    if (!/^sqlite:[A-Za-z0-9][A-Za-z0-9._-]*$/.test(databaseUrl)) throw new Error('SQLite URL must be a relative approved filename.');
    let path = null;
    const invoke = (command, payload) => root.__TAURI__.core.invoke(command, payload);
    return {
      databaseUrl,
      async open() {
        if (!isTauri()) return { ok: false, skipped: true, reason: 'not-tauri-runtime' };
        path = await invoke('plugin:sql|load', { db: databaseUrl });
        await this.execute('PRAGMA foreign_keys = ON');
        return { ok: true, opened: true };
      },
      async execute(query, values = []) {
        if (!path) throw new Error('SQLite database is not open.');
        const result = await invoke('plugin:sql|execute', { db: path, query, values });
        return { rowsAffected: result[0], lastInsertId: result[1] };
      },
      async select(query, values = []) {
        if (!path) throw new Error('SQLite database is not open.');
        return invoke('plugin:sql|select', { db: path, query, values });
      },
      async transaction(work) {
        const statements = [];
        const tx = {
          execute(query, values = []) { statements.push({ query, values }); return Promise.resolve({ rowsAffected: 1 }); },
          select() { throw new Error('Transactional SELECT is not supported by the batch transaction boundary.'); }
        };
        const result = await work(tx);
        if (statements.length) await invoke('sqlite_transaction', { db: path, statements });
        return result;
      },
      async close() {
        if (!path) return { ok: true, closed: true, alreadyClosed: true };
        const current = path;
        path = null;
        const closed = await invoke('plugin:sql|close', { db: current });
        return { ok: Boolean(closed), closed: Boolean(closed) };
      }
    };
  }
  root.createSqliteDatabase = createSqliteDatabase;
  if (typeof module !== 'undefined' && module.exports) module.exports = { createSqliteDatabase };
})(typeof window !== 'undefined' ? window : globalThis);
