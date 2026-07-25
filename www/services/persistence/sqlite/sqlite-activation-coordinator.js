(function (root) {
  'use strict';

  const DATABASE_URL = root.appProfile?.databaseFilename ? `sqlite:${root.appProfile.databaseFilename}` : null;
  const QA_DATABASE_URL = 'sqlite:technical-provider-active-qa.sqlite3';
  const ACTIVATION_VERSION = 1;
  const MAX_ATTEMPTS = 3;
  const STATES = Object.freeze({
    UNINITIALIZED: 'uninitialized', SQLITE_INITIALIZING: 'sqlite_initializing', MIGRATION_REQUIRED: 'migration_required',
    IMPORT_REQUIRED: 'import_required', IMPORT_RUNNING: 'import_running', VERIFICATION_RUNNING: 'verification_running',
    SQLITE_READY: 'sqlite_ready', SQLITE_ACTIVE: 'sqlite_active', SQLITE_FAILED: 'sqlite_failed', NEW_INSTALL_INITIALIZING: 'new_install_initializing',
    RECOVERY_REQUIRED: 'recovery_required', RESTORE_IN_PROGRESS: 'restore_in_progress',
    LOCALSTORAGE_FALLBACK: 'localstorage_fallback', BLOCKED_INCOMPATIBLE_SCHEMA: 'blocked_incompatible_schema',
    BLOCKED: 'blocked', MANUAL_REVIEW_REQUIRED: 'manual_review_required'
  });
  const RECOMMENDATIONS = Object.freeze({ USE_SQLITE: 'use_sqlite', KEEP_LOCALSTORAGE: 'keep_localstorage', BLOCK_STARTUP: 'block_startup', MANUAL_REVIEW: 'require_manual_review' });
  const ERROR_CODES = Object.freeze(['sqlite_unavailable','migration_failed','incompatible_schema','import_failed','verification_failed','import_conflict','abandoned_import_run','metadata_write_failed','activation_attempt_limit_reached']);
  const metadataKeys = Object.freeze(['persistence_provider_target','sqlite_activation_status','sqlite_activation_version','last_successful_import_run_id','last_verification_at','source_storage_fingerprint','fallback_reason','activation_attempt_count']);
  const clone = value => value == null ? value : JSON.parse(JSON.stringify(value));
  const safeError = error => ({ message: error instanceof Error ? error.message : String(error), cause: error });
  const now = () => new Date().toISOString();

  function createActivationCoordinator(options = {}) {
    const dependencies = {
      createDatabase: options.createDatabase || root.createSqliteDatabase,
      migrations: options.migrations || root.sqliteMigrations,
      importerApi: options.importerApi || root.sqliteLocalStorageImporter,
      storage: options.storage || root.localStorage,
      isTauri: options.isTauri || (() => Boolean(root.__TAURI__?.core?.invoke)),
      logger: options.logger || root.console,
      inspectPersistence: options.inspectPersistence || (async request => root.__TAURI__?.core?.invoke ? root.__TAURI__.core.invoke('sqlite_recovery_inspect', { request }) : { code:'new_install_allowed', recoverable:true, providerRecommendation:'initialize_sqlite', backupAvailability:false, userActionRequired:false, metadata:{ testBoundary:true } }),
      markActivated: options.markActivated || (async request => root.__TAURI__?.core?.invoke ? root.__TAURI__.core.invoke('sqlite_recovery_mark_activated', request) : undefined)
    };
    let database = null;
    let importer = null;
    let attempts = 0;
    let diagnostics = [];
    let preparation = null;
    let state = makeState(STATES.UNINITIALIZED, false, false, RECOMMENDATIONS.KEEP_LOCALSTORAGE, {});

    function makeState(code, recoverable, userActionRequired, recommendedProvider, metadata) {
      return Object.freeze({ code, timestamp: now(), recoverable, userActionRequired, recommendedProvider, metadata: clone(metadata || {}) });
    }
    function transition(code, recoverable, userActionRequired, recommendation, metadata = {}) {
      state = makeState(code, recoverable, userActionRequired, recommendation, metadata);
      diagnostics.push({ code, timestamp: state.timestamp, ...clone(metadata) });
      return state;
    }
    function reasonFor(error, fallback) {
      const message = String(error?.message || error);
      if (/INCOMPATIBLE_SCHEMA|CHECKSUM_MISMATCH/.test(message)) return 'incompatible_schema';
      const recovery = ['restore_available','missing_database_blocked','corrupt_database','manual_review_required'].find(code => message.includes(code));
      if (recovery) return recovery;
      const controlled = ERROR_CODES.find(code => message.includes(code));
      if (controlled) return controlled;
      return fallback;
    }
    async function writeMetadata(values) {
      const timestamp = now();
      try {
        for (const [key, value] of Object.entries(values)) {
          if (!metadataKeys.includes(key)) continue;
          await database.execute('INSERT INTO app_metadata (key,value_json,updated_at) VALUES ($1,$2,$3) ON CONFLICT(key) DO UPDATE SET value_json=excluded.value_json,updated_at=excluded.updated_at', [key, JSON.stringify(value), timestamp]);
        }
      } catch (error) {
        const wrapped = new Error('metadata_write_failed'); wrapped.cause = error; throw wrapped;
      }
    }
    async function initializeSqlitePersistence({ qa = false } = {}) {
      if (!dependencies.isTauri() && !options.allowNonTauri) throw new Error('sqlite_unavailable');
      if(!DATABASE_URL)throw new Error('active_profile_database_missing');
      const databaseUrl = qa ? QA_DATABASE_URL : DATABASE_URL;
      const inspected = dependencies.importerApi.inspectLegacyStorage ? dependencies.importerApi.inspectLegacyStorage(dependencies.storage) : { rawFingerprint:null };
      const recovery = await dependencies.inspectPersistence({ db:databaseUrl,profileId:root.appProfile?.profileId,appIdentifier:root.appProfile?.appIdentifier,databaseFilename:root.appProfile?.databaseFilename,recoverySubdirectory:root.appProfile?.recoverySubdirectory,backupsSubdirectory:root.appProfile?.backupsSubdirectory, sourceFingerprint:null, activationEvidence:root.persistenceProviderState?.code === STATES.SQLITE_ACTIVE });
      if (!['new_install_allowed','existing_database'].includes(recovery.code)) { const error=new Error(recovery.code); error.recoveryDecision=recovery; throw error; }
      if (recovery.code === 'new_install_allowed') transition(STATES.NEW_INSTALL_INITIALIZING, true, false, RECOMMENDATIONS.KEEP_LOCALSTORAGE, recovery.metadata);
      database = dependencies.createDatabase(databaseUrl);
      const opened = await database.open();
      if (!opened?.ok) throw new Error('sqlite_unavailable');
      const migrations = await dependencies.migrations.applyMigrations(database);
      importer = dependencies.importerApi.createImporter({ storage: dependencies.storage, database });
      return { databaseUrl, migrations, recovery };
    }
    async function verifySqliteReadiness(source, plan) {
      transition(STATES.VERIFICATION_RUNNING, true, false, RECOMMENDATIONS.KEEP_LOCALSTORAGE, { fingerprint: source.rawFingerprint });
      const applied = await database.select('SELECT version,name,checksum FROM schema_migrations ORDER BY version');
      const running = await database.select("SELECT id FROM import_runs WHERE COALESCE(status,state) = $1", ['running']);
      if (running.length) return { ok: false, blocked: true, reason: 'abandoned_import_run', checks: { migrations: applied.length, runningImports: running.length } };
      let verification;
      if (plan?.status === 'already_imported') {
        const run = (await database.select('SELECT id,report_json FROM import_runs WHERE source_type=$1 AND source_fingerprint=$2 AND COALESCE(status,state) IN ($3,$4)', ['localStorage', source.rawFingerprint, 'completed', 'completed_with_warnings']))[0];
        const counts = (await database.select('SELECT (SELECT COUNT(*) FROM customers) customers,(SELECT COUNT(*) FROM quotes) quotes,(SELECT COALESCE(SUM(grand_total_cents),0) FROM quotes) grand_total_cents'))[0] || {};
        let report = {}; try { report = JSON.parse(run?.report_json || '{}'); } catch (_) {}
        const expected = report.sourceCounts || {};
        verification = { ok: Boolean(run) && Number(counts.customers) >= Number(expected.customers || 0) && Number(counts.quotes) >= Number(expected.quotes || 0), light: true, counts, runId: run?.id || null };
      } else if (plan && (plan.customers.length || plan.quotes.length)) verification = await importer.verifyImport(plan);
      else {
        const counts = (await database.select('SELECT (SELECT COUNT(*) FROM customers) customers,(SELECT COUNT(*) FROM quotes) quotes'))[0] || {};
        verification = { ok: true, emptyBusinessSource: true, counts };
      }
      return { ...verification, blocked: !verification.ok, reason: verification.ok ? null : 'verification_failed', checks: { migrations: applied.length, runningImports: 0, counters: verification.countersMatch !== false, settings: verification.settingsMatch !== false, quoteNumbers: verification.quoteNumbersMatch !== false, totals: verification.grandTotalCents ? verification.grandTotalCents.expected === verification.grandTotalCents.actual : true } };
    }
    async function runPreparation(config = {}) {
      if (attempts >= MAX_ATTEMPTS) return transition(STATES.LOCALSTORAGE_FALLBACK, false, true, RECOMMENDATIONS.MANUAL_REVIEW, { reason: 'activation_attempt_limit_reached', attempts });
      attempts += 1;
      transition(STATES.SQLITE_INITIALIZING, true, false, RECOMMENDATIONS.KEEP_LOCALSTORAGE, { attempt: attempts, qa: Boolean(config.qa) });
      try {
        const initialized = await initializeSqlitePersistence(config);
        const source = importer.inspectLegacyStorage();
        if (source.fatal?.length) throw new Error(source.fatal.some(x => x.code === 'unsupported_schema') ? 'incompatible_schema' : 'import_conflict');
        let plan = await importer.createImportPlan(source);
        if (plan.status !== 'already_imported' && (source.customers.length || source.quotes.length)) {
          transition(STATES.IMPORT_REQUIRED, true, false, RECOMMENDATIONS.KEEP_LOCALSTORAGE, { fingerprint: source.rawFingerprint, customers: source.customers.length, quotes: source.quotes.length });
          if (plan.conflicts?.length || plan.errors?.length) throw new Error('import_conflict');
          transition(STATES.IMPORT_RUNNING, true, false, RECOMMENDATIONS.KEEP_LOCALSTORAGE, { runId: plan.runId });
          if (database.backupService) await database.backupService.createBackup({ type: 'pre_import', reason: 'localstorage_import' });
          await importer.executeImport(plan);
        } else if (plan.status !== 'already_imported' && (source.theme != null || source.palette != null)) {
          await importer.executeImport(plan);
        }
        const verification = await verifySqliteReadiness(source, plan);
        if (!verification.ok) throw new Error(verification.reason || 'verification_failed');
        const warnings = Number(plan.warnings?.length || 0);
        await writeMetadata({ persistence_provider_target: 'sqlite', sqlite_activation_status: warnings ? 'ready_with_warnings' : 'ready', sqlite_activation_version: ACTIVATION_VERSION, last_successful_import_run_id: plan.runId || null, last_verification_at: now(), source_storage_fingerprint: source.rawFingerprint, fallback_reason: null, activation_attempt_count: attempts });
        await dependencies.markActivated({ db: initialized.databaseUrl,profileId:root.appProfile?.profileId,appIdentifier:root.appProfile?.appIdentifier,databaseFilename:root.appProfile?.databaseFilename,recoverySubdirectory:root.appProfile?.recoverySubdirectory,backupsSubdirectory:root.appProfile?.backupsSubdirectory, sourceFingerprint: source.rawFingerprint || null });
        return transition(config.qa ? STATES.SQLITE_ACTIVE : STATES.SQLITE_READY, true, false, RECOMMENDATIONS.USE_SQLITE, { databaseUrl: initialized.databaseUrl, fingerprint: source.rawFingerprint, verification: clone(verification), warnings, qa: Boolean(config.qa), activeProvider: root.persistenceProvider?.type || null });
      } catch (error) {
        const reason = reasonFor(error, 'sqlite_unavailable');
        const incompatible = reason === 'incompatible_schema';
        const manual = ['verification_failed','import_conflict','abandoned_import_run','restore_available','missing_database_blocked','corrupt_database','manual_review_required'].includes(reason);
        const blocked = incompatible || reason === 'migration_failed';
        try { if (database) await writeMetadata({ persistence_provider_target: 'localStorage', sqlite_activation_status: 'blocked', sqlite_activation_version: ACTIVATION_VERSION, fallback_reason: reason, activation_attempt_count: attempts }); } catch (_) {}
        diagnostics.push({ code: reason, timestamp: now() });
        if (options.captureTechnicalCause) options.captureTechnicalCause(safeError(error));
        const recoveryRequired = ['restore_available','missing_database_blocked','corrupt_database'].includes(reason);
        return transition(incompatible ? STATES.BLOCKED_INCOMPATIBLE_SCHEMA : recoveryRequired ? STATES.RECOVERY_REQUIRED : manual ? STATES.MANUAL_REVIEW_REQUIRED : blocked ? STATES.BLOCKED : STATES.LOCALSTORAGE_FALLBACK, !blocked && !manual, blocked || manual, manual ? RECOMMENDATIONS.MANUAL_REVIEW : blocked ? RECOMMENDATIONS.BLOCK_STARTUP : RECOMMENDATIONS.KEEP_LOCALSTORAGE, { reason, attempt: attempts, recoveryDecision:error?.recoveryDecision ? clone(error.recoveryDecision) : undefined });
      } finally {
        if (database) { try { await database.close(); } catch (_) {} }
        database = null; importer = null;
      }
    }
    function prepareSqliteActivation(config = {}) { if (!preparation) preparation = runPreparation(config).finally(() => { preparation = null; }); return preparation; }
    function inspectActivationState() { return clone(state); }
    function getProviderRecommendation() { return state.recommendedProvider; }
    function getActivationDiagnostics() { return clone({ state, attempts, maxAttempts: MAX_ATTEMPTS, events: diagnostics }); }
    function resetActivationSessionState() { attempts = 0; diagnostics = []; preparation = null; state = makeState(STATES.UNINITIALIZED, false, false, RECOMMENDATIONS.KEEP_LOCALSTORAGE, { qaReset: true }); return inspectActivationState(); }
    return Object.freeze({ inspectActivationState, initializeSqlitePersistence, prepareSqliteActivation, verifySqliteReadiness, getProviderRecommendation, getActivationDiagnostics, resetActivationSessionState });
  }

  const api = Object.freeze({ DATABASE_URL, QA_DATABASE_URL, ACTIVATION_VERSION, MAX_ATTEMPTS, STATES, RECOMMENDATIONS, ERROR_CODES, createActivationCoordinator });
  root.sqliteActivation = api;
  root.sqliteActivationCoordinator = createActivationCoordinator();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
