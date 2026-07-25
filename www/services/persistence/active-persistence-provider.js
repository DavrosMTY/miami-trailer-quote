(function (root) {
  'use strict';

  const STATES = Object.freeze({
    INITIALIZING: 'initializing',
    SQLITE_ACTIVE: 'sqlite_active',
    LOCALSTORAGE_FALLBACK: 'localstorage_fallback',
    BLOCKED: 'blocked',
    MANUAL_REVIEW_REQUIRED: 'manual_review_required', RECOVERY_REQUIRED: 'recovery_required'
  });
  const clone = value => value == null ? value : JSON.parse(JSON.stringify(value));
  const QA_DATABASE_URL = 'sqlite:technical-provider-active-qa.sqlite3';

  function createActivePersistenceProvider(options = {}) {
    const coordinator = options.coordinator || root.sqliteActivationCoordinator;
    const localProvider = options.localProvider || root.persistenceProvider;
    const createSqliteProvider = options.createSqliteProvider || root.createSqliteRepositoryProvider;
    const databaseUrl = options.databaseUrl || root.sqliteActivation?.DATABASE_URL || (root.appProfile?.databaseFilename ? `sqlite:${root.appProfile.databaseFilename}` : null);
    if(!databaseUrl)throw new Error('active_profile_database_missing');
    let activeProvider = null;
    let state = Object.freeze({ code: STATES.INITIALIZING, ready: false, reason: null });
    let initialization = null;

    function publish(code, ready, reason, recommendation) {
      state = Object.freeze({ code, ready, reason: reason || null, recommendation: recommendation || null });
      root.persistenceProviderState = clone(state);
      return state;
    }

    async function activateSqlite(prepared, config) {
      const provider = createSqliteProvider(config.qa ? (options.qaDatabaseUrl || QA_DATABASE_URL) : databaseUrl);
      const initialized = await provider.initialize();
      if (!initialized?.ok) throw new Error('provider_initialization_failed');
      const timestamp = new Date().toISOString();
      const fingerprint = prepared?.metadata?.fingerprint || null;
      await provider.metadata.setMetadata('active_provider', 'sqlite');
      await provider.metadata.setMetadata('sqlite_activation_status', STATES.SQLITE_ACTIVE);
      await provider.metadata.setMetadata('activated_at', timestamp);
      await provider.metadata.setMetadata('activation_version', root.sqliteActivation?.ACTIVATION_VERSION || 1);
      await provider.metadata.setMetadata('last_verified_at', timestamp);
      await provider.metadata.setMetadata('source_fingerprint', fingerprint);
      await provider.metadata.setMetadata('fallback_reason', null);
      await provider.metadata.setMetadata('localstorage_backup_status', 'retained_read_only');
      activeProvider = provider;
      root.persistenceProvider = provider;
      publish(STATES.SQLITE_ACTIVE, true, null, 'use_sqlite');
      return provider;
    }

    async function initialize(config = {}) {
      if (initialization) return initialization;
      initialization = (async () => {
        publish(STATES.INITIALIZING, false, null, null);
        const prepared = await coordinator.prepareSqliteActivation(config);
        const recommendation = prepared?.recommendedProvider || coordinator.getProviderRecommendation();
        if (recommendation === 'use_sqlite') {
          try { return await activateSqlite(prepared, config); }
          catch (error) {
            activeProvider = null;
            publish(STATES.BLOCKED, false, 'provider_initialization_failed', 'block_startup');
            throw Object.assign(new Error('provider_initialization_failed'), { cause: error });
          }
        }
        if (recommendation === 'keep_localstorage') {
          activeProvider = localProvider;
          root.persistenceProvider = localProvider;
          publish(STATES.LOCALSTORAGE_FALLBACK, true, prepared?.metadata?.reason || 'sqlite_unavailable', recommendation);
          root.console?.warn?.('SQLite unavailable; controlled localStorage fallback is active.');
          return localProvider;
        }
        const manual = recommendation === 'require_manual_review';
        activeProvider = null;
        const recovery = ['restore_available','missing_database_blocked','corrupt_database'].includes(prepared?.metadata?.reason);
        publish(recovery ? STATES.RECOVERY_REQUIRED : manual ? STATES.MANUAL_REVIEW_REQUIRED : STATES.BLOCKED, false, prepared?.metadata?.reason || (manual ? 'manual_review_required' : 'activation_blocked'), recommendation);
        throw new Error(manual ? 'manual_review_required' : 'activation_blocked');
      })();
      return initialization;
    }

    function getProvider() {
      if (!state.ready || !activeProvider) throw new Error(state.code === STATES.INITIALIZING ? 'provider_not_ready' : state.reason || 'activation_blocked');
      return activeProvider;
    }
    function getState() { return clone(state); }
    async function close() { if (activeProvider?.type === 'sqlite') await activeProvider.close(); activeProvider = null; }

    return Object.freeze({ initialize, getProvider, getState, close, STATES });
  }

  root.createActivePersistenceProvider = createActivePersistenceProvider;
  root.activePersistenceProvider = createActivePersistenceProvider();
  if (typeof module !== 'undefined' && module.exports) module.exports = { createActivePersistenceProvider, STATES, QA_DATABASE_URL };
})(typeof window !== 'undefined' ? window : globalThis);
