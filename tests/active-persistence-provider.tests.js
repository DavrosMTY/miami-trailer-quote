const assert = require('assert');
global.appProfile = { profileId:'technical-provider-qa', appIdentifier:'com.example.technical.provider.qa', databaseFilename:'technical-provider-qa.sqlite3' };
const active = require('../www/services/persistence/active-persistence-provider.js');

function providerHarness(recommendation, reason) {
  const metadata = {}, calls = [];
  const sqlite = {
    type:'sqlite', customers:{}, quotes:{}, settings:{}, counters:{},
    metadata:{ async setMetadata(key,value){ metadata[key]=value; } },
    async initialize(){ calls.push('sqlite.initialize'); return {ok:true}; }, async close(){ calls.push('sqlite.close'); }
  };
  const local = { type:'localStorage', marker:'read-only-backup' };
  const coordinator = {
    async prepareSqliteActivation(){ calls.push('coordinator'); return {recommendedProvider:recommendation,metadata:{reason,fingerprint:'fnv1a32:test'}}; },
    getProviderRecommendation(){ return recommendation; }
  };
  const selector = active.createActivePersistenceProvider({ coordinator, localProvider:local, createSqliteProvider:url=>{ calls.push(url); return sqlite; } });
  return { selector, sqlite, local, metadata, calls };
}

const tests = [], test = (name, run) => tests.push([name, run]);
test('fresh install activates sqlite', async()=>{const h=providerHarness('use_sqlite');assert.equal((await h.selector.initialize()).type,'sqlite');assert.equal(h.selector.getState().code,'sqlite_active');});
test('provider type becomes sqlite', async()=>{const h=providerHarness('use_sqlite');await h.selector.initialize();assert.equal(h.selector.getProvider().type,'sqlite');});
test('activation runs only once per session', async()=>{const h=providerHarness('use_sqlite');await Promise.all([h.selector.initialize(),h.selector.initialize()]);assert.equal(h.calls.filter(x=>x==='coordinator').length,1);});
test('QA uses isolated active-provider database', async()=>{const h=providerHarness('use_sqlite');await h.selector.initialize({qa:true});assert.ok(h.calls.includes(active.QA_DATABASE_URL));});
test('allowed fallback selects localStorage', async()=>{const h=providerHarness('keep_localstorage','sqlite_unavailable');assert.equal(await h.selector.initialize(),h.local);assert.equal(h.selector.getState().code,'localstorage_fallback');});
test('blocked state exposes no provider', async()=>{const h=providerHarness('block_startup','incompatible_schema');await assert.rejects(h.selector.initialize(),/activation_blocked/);assert.equal(h.selector.getState().code,'blocked');assert.throws(()=>h.selector.getProvider());});
test('manual review exposes no provider', async()=>{const h=providerHarness('require_manual_review','verification_mismatch');await assert.rejects(h.selector.initialize(),/manual_review_required/);assert.equal(h.selector.getState().code,'manual_review_required');});
test('activation metadata is complete', async()=>{const h=providerHarness('use_sqlite');await h.selector.initialize();for(const key of ['active_provider','sqlite_activation_status','activated_at','activation_version','last_verified_at','source_fingerprint','fallback_reason','localstorage_backup_status'])assert.ok(Object.prototype.hasOwnProperty.call(h.metadata,key),key);assert.equal(h.metadata.localstorage_backup_status,'retained_read_only');});
test('diagnostics metadata contains no PII', async()=>{const h=providerHarness('use_sqlite');await h.selector.initialize();assert.ok(!JSON.stringify(h.selector.getState()).includes('customer'));});

(async()=>{for(const [name,run] of tests){await run();console.log(`ok - ${name}`);}console.log(`${tests.length} active persistence provider tests passed`);})().catch(error=>{console.error(error.stack||error);process.exit(1);});
