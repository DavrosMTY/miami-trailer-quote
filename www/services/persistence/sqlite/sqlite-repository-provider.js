(function (root) {
  'use strict';
  function createSqliteRepositoryProvider(databaseUrl = root.appProfile?.databaseFilename ? `sqlite:${root.appProfile.databaseFilename}` : null) {
    if (!databaseUrl) throw new Error('active_profile_database_missing');
    const backup = root.sqliteBackup?.createBackupService({ databaseUrl });
    const database = root.createSqliteDatabase(databaseUrl, { backupService: backup });
    const counters = root.createSqliteCounterRepository(database);
    return {
      type: 'sqlite', providerType: 'sqlite-repository-provider', isAsync: true, schemaVersion: 2,
      capabilities: { transactions: true, persistent: true, offline: true, backup: Boolean(backup) }, database, backup,
      customers: root.createSqliteCustomerRepository(database),
      quotes: root.createSqliteQuoteRepository(database, counters),
      settings: root.createSqliteSettingsRepository(database), metadata: root.createSqliteMetadataRepository(database), counters,
      async initialize() { const opened = await database.open(); if (!opened.ok) return opened; const migrations = await root.sqliteMigrations.applyMigrations(database); return { ok: true, opened: true, migrations }; },
      close: () => database.close()
    };
  }
  root.createSqliteRepositoryProvider = createSqliteRepositoryProvider;
  if (typeof module !== 'undefined' && module.exports) module.exports = { createSqliteRepositoryProvider };
})(typeof window !== 'undefined' ? window : globalThis);
