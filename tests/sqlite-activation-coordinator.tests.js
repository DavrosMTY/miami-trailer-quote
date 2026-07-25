const assert = require('assert');
const path = require('path');
const modulePath = path.resolve(__dirname, '../www/services/persistence/sqlite/sqlite-activation-coordinator.js');
global.persistenceProvider = { type: 'localStorage' };
global.appProfile = { profileId:'technical-activation-qa', appIdentifier:'com.example.technical.activation.qa', databaseFilename:'technical-activation-qa.sqlite3', recoverySubdirectory:'recovery', backupsSubdirectory:'backups' };
const activation = require(modulePath);

function source(overrides = {}) { return { rawFingerprint: 'fnv1a32:fixture', customers: [], quotes: [], counters: {}, theme: null, palette: null, fatal: [], ...overrides }; }
function harness(config = {}) {
  const calls = [], metadata = {};
  const database = {
    async open() { if (config.openFailure) throw new Error('open failed'); return { ok: true }; },
    async close() { calls.push('close'); return { ok: true, closed: true }; },
    async execute(sql, values = []) { calls.push({ sql, values }); if (/app_metadata/.test(sql)) metadata[values[0]] = JSON.parse(values[1]); if (config.metadataFailure && /app_metadata/.test(sql)) throw new Error('write'); return { rowsAffected: 1 }; },
    async select(sql) {
      if (/schema_migrations/.test(sql)) return config.migrations || [{ version: 1 }, { version: 2 }, { version: 3 }];
      if (/COALESCE\(status,state\) =/.test(sql)) return config.abandoned ? [{ id: 'private' }] : [];
      if (/source_fingerprint/.test(sql)) return config.priorRun ? [{ id: 'prior-safe', report_json: JSON.stringify({ sourceCounts: config.expected || { customers: 0, quotes: 0 } }) }] : [];
      if (/COUNT\(\*\) FROM customers/.test(sql)) return [config.counts || { customers: 0, quotes: 0, grand_total_cents: 0 }];
      return [];
    }
  };
  const inspection = source(config.source);
  const plan = config.plan || { ok: true, status: config.priorRun ? 'already_imported' : 'ready', runId: 'run-safe', customers: [], quotes: [], warnings: [], errors: [], conflicts: [] };
  const importer = { inspectLegacyStorage: () => inspection, createImportPlan: async () => plan, executeImport: async () => { calls.push('import'); if (config.importFailure) throw new Error('import_failed'); return { ok: true }; }, verifyImport: async () => config.verification || { ok: true, countersMatch: true, settingsMatch: true, quoteNumbersMatch: true, grandTotalCents: { expected: 0, actual: 0 } } };
  const coordinator = activation.createActivationCoordinator({ allowNonTauri: true, isTauri: () => true, inspectPersistence:async()=>config.recoveryDecision||{code:'new_install_allowed',metadata:{}}, markActivated:async()=>calls.push('manifest'), createDatabase: url => { calls.push(url); return database; }, migrations: { applyMigrations: async () => { if (config.migrationFailure) throw new Error(config.migrationFailure); return { versions: [1, 2, 3] }; } }, importerApi: { createImporter: () => importer }, storage: {} });
  return { coordinator, calls, metadata };
}

const tests = [], test = (name, fn) => tests.push([name, fn]);
test('fresh install with empty storage is ready', async () => assert.equal((await harness().coordinator.prepareSqliteActivation()).code, 'sqlite_ready'));
test('storage requiring import is imported and verified', async () => { const h=harness({source:{customers:[{id:'pii'}]},plan:{ok:true,status:'ready',runId:'safe',customers:[{id:'pii'}],quotes:[],warnings:[],errors:[],conflicts:[]}}); await h.coordinator.prepareSqliteActivation(); assert.ok(h.calls.includes('import')); });
test('already imported fingerprint uses light verification', async () => { const h=harness({priorRun:true}); const s=await h.coordinator.prepareSqliteActivation(); assert.equal(s.metadata.verification.light,true); assert.ok(!h.calls.includes('import')); });
test('ready with warnings persists status', async () => { const h=harness({plan:{ok:true,status:'ready',runId:'safe',customers:[],quotes:[],warnings:[{code:'recoverable'}],errors:[],conflicts:[]}}); await h.coordinator.prepareSqliteActivation(); assert.equal(h.metadata.sqlite_activation_status,'ready_with_warnings'); });
test('incompatible schema blocks startup', async () => assert.equal((await harness({migrationFailure:'INCOMPATIBLE_SCHEMA_VERSION'}).coordinator.prepareSqliteActivation()).recommendedProvider,'block_startup'));
test('migration failure falls back', async () => assert.equal((await harness({migrationFailure:'disk'}).coordinator.prepareSqliteActivation()).recommendedProvider,'keep_localstorage'));
test('import failure falls back', async () => { const h=harness({importFailure:true,source:{customers:[{}]},plan:{ok:true,status:'ready',runId:'safe',customers:[{}],quotes:[],warnings:[],errors:[],conflicts:[]}}); assert.equal((await h.coordinator.prepareSqliteActivation()).code,'localstorage_fallback'); });
test('verification mismatch is blocked from sqlite recommendation', async () => { const h=harness({source:{quotes:[{}]},plan:{ok:true,status:'ready',runId:'safe',customers:[],quotes:[{}],warnings:[],errors:[],conflicts:[]},verification:{ok:false}}); assert.notEqual((await h.coordinator.prepareSqliteActivation()).recommendedProvider,'use_sqlite'); });
test('abandoned import run falls back', async () => assert.equal((await harness({abandoned:true}).coordinator.prepareSqliteActivation()).metadata.reason,'abandoned_import_run'));
test('retry limit requires manual review', async () => { const c=harness({openFailure:true}).coordinator; await c.prepareSqliteActivation(); await c.prepareSqliteActivation(); await c.prepareSqliteActivation(); assert.equal((await c.prepareSqliteActivation()).recommendedProvider,'require_manual_review'); });
test('provider remains localStorage and no dual write occurs', async () => { const h=harness(); await h.coordinator.prepareSqliteActivation(); assert.equal(global.persistenceProvider.type,'localStorage'); assert.ok(!h.calls.some(x=>typeof x==='object'&&/localStorage/i.test(x.sql))); });
test('QA uses isolated database and temporary active state', async () => { const h=harness(); const s=await h.coordinator.prepareSqliteActivation({qa:true}); assert.equal(h.calls[0],activation.QA_DATABASE_URL); assert.equal(s.code,'sqlite_active'); assert.equal(global.persistenceProvider.type,'localStorage'); });
test('activation metadata is persisted', async () => { const h=harness(); await h.coordinator.prepareSqliteActivation(); assert.equal(h.metadata.persistence_provider_target,'sqlite'); assert.equal(h.metadata.sqlite_activation_version,1); });
test('diagnostics contain no source PII', async () => { const h=harness({source:{customers:[{firstName:'SECRET-NAME'}]}}); await h.coordinator.prepareSqliteActivation(); assert.ok(!JSON.stringify(h.coordinator.getActivationDiagnostics()).includes('SECRET-NAME')); });
test('reset clears QA session state', async () => { const c=harness().coordinator; await c.prepareSqliteActivation(); assert.equal(c.resetActivationSessionState().code,'uninitialized'); });
test('missing database with manifest blocks before open',async()=>{const h=harness({recoveryDecision:{code:'missing_database_blocked',recoverable:false,providerRecommendation:'require_manual_review',backupAvailability:false,userActionRequired:true,metadata:{manifestPresent:true}}});const s=await h.coordinator.prepareSqliteActivation();assert.equal(s.code,'recovery_required');assert.ok(!h.calls.some(x=>String(x).startsWith('sqlite:')))});
test('missing database with backup recommends recovery before open',async()=>{const h=harness({recoveryDecision:{code:'restore_available',recoverable:true,providerRecommendation:'require_manual_review',backupAvailability:true,userActionRequired:true,metadata:{}}});const s=await h.coordinator.prepareSqliteActivation();assert.equal(s.metadata.reason,'restore_available');assert.ok(!h.calls.some(x=>String(x).startsWith('sqlite:')))});
test('corrupt current database blocks writes',async()=>{const h=harness({recoveryDecision:{code:'corrupt_database',recoverable:true,providerRecommendation:'require_manual_review',backupAvailability:true,userActionRequired:true,metadata:{}}});const s=await h.coordinator.prepareSqliteActivation();assert.equal(s.recommendedProvider,'require_manual_review');assert.ok(!h.calls.some(x=>typeof x==='object'))});

(async()=>{for(const [name,fn] of tests){await fn();console.log(`ok - ${name}`)}console.log(`${tests.length} sqlite activation coordinator tests passed`)})().catch(error=>{console.error(error);process.exit(1)});
