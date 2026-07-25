'use strict';
const assert=require('assert');const fs=require('fs');const path=require('path');const vm=require('vm');const {spawnSync}=require('child_process');const core=require('../scripts/profile-core');
let passed=0;function test(name,fn){try{fn();passed++;console.log(`PASS ${name}`)}catch(e){console.error(`FAIL ${name}: ${e.stack||e}`);process.exitCode=1}}
function invalid(change){const p=JSON.parse(JSON.stringify(core.resolveProfile('miami-trailer')));change(p);return p}
test('Miami profile is valid',()=>assert.equal(core.resolveProfile('miami-trailer').productName,'Miami Trailer Quote'));
test('shared defaults load',()=>assert.equal(core.loadDefaults().features.backups,true));
test('overrides replace arrays and merge objects',()=>{const x=core.mergeProfileWithDefaults({app:{supportedLocales:['en-US']},branding:{colors:{a:1,b:2}},businessRules:{},features:{},contact:{branches:[{code:'X'}]}},{profile:{supportedLocales:['es-MX']},branding:{colors:{b:3}},businessRules:{},features:{},contact:{branches:[]}});assert.deepEqual(x.supportedLocales,['es-MX']);assert.deepEqual(x.branding.colors,{a:1,b:3});assert.deepEqual(x.contact.branches,[])});
test('runtime config deeply frozen',()=>{const p=core.resolveProfile('miami-trailer');assert.ok(Object.isFrozen(p)&&Object.isFrozen(p.features)&&Object.isFrozen(p.contact.branches))});
test('missing profile fails',()=>assert.throws(()=>core.resolveProfile('does-not-exist'),/not found/));
test('future schema fails',()=>assert.throws(()=>core.validateProfile(invalid(p=>p.schemaVersion=2)),/future schemaVersion/));
test('invalid app identifier fails',()=>assert.throws(()=>core.validateProfile(invalid(p=>p.appIdentifier='bad id')),/appIdentifier/));
test('unsafe database filename fails',()=>assert.throws(()=>core.validateProfile(invalid(p=>p.databaseFilename='../x.sqlite3')),/databaseFilename/));
test('asset traversal fails',()=>assert.throws(()=>core.validateProfile(invalid(p=>p.assetsDirectory='../assets')),/assetsDirectory/));
test('invalid quote prefix fails',()=>assert.throws(()=>core.validateProfile(invalid(p=>p.quotePrefix='mi a')),/quotePrefix/));
test('profile collision detection succeeds for current set',()=>assert.equal(core.validateCollisions(),true));
test('secret names detected',()=>assert.deepEqual(core.scanSecrets({nested:{apiKey:'x'}}),['profile.nested.apiKey']));
test('active profile build selection defaults to Miami',()=>{const r=spawnSync(process.execPath,['scripts/profile-cli.js','build-config'],{cwd:path.resolve(__dirname,'..'),encoding:'utf8'});assert.equal(r.status,0);assert.match(r.stdout,/miami-trailer/)});
test('generated build config has compile-time identifier',()=>{const x=JSON.parse(fs.readFileSync(path.resolve(__dirname,'../generated/tauri-profile-config.json')));assert.equal(x.identifier,'com.miamitrailer.quote')});
test('runtime loader exposes immutable active profile',()=>{const source=fs.readFileSync(path.resolve(__dirname,'../www/generated/runtime-profile.js'),'utf8')+fs.readFileSync(path.resolve(__dirname,'../www/services/config/profile-loader.js'),'utf8');const window={};vm.runInNewContext(source,{window,globalThis:window,Date,JSON,Object,Error,Boolean,String,RegExp});assert.equal(window.appProfile.profileId,'miami-trailer');assert.ok(Object.isFrozen(window.appProfile));assert.equal(window.profileLoader.isFeatureEnabled('quotes'),true)});
test('database filename is consumed by SQLite bootstrap',()=>assert.match(fs.readFileSync(path.resolve(__dirname,'../www/services/persistence/sqlite-bootstrap.js'),'utf8'),/appProfile\?\.databaseFilename/));
test('quote prefix is consumed by counter',()=>assert.match(fs.readFileSync(path.resolve(__dirname,'../www/services/persistence/sqlite/sqlite-counter-repository.js'),'utf8'),/appProfile\?\.quotePrefix/));
test('backup database filename comes from profile',()=>assert.match(fs.readFileSync(path.resolve(__dirname,'../www/services/persistence/sqlite/sqlite-backup-service.js'),'utf8'),/appProfile\?\.databaseFilename/));
test('all feature flags are boolean',()=>{const f=core.resolveProfile('miami-trailer').features;for(const k of core.FEATURE_NAMES)assert.equal(typeof f[k],'boolean',k)});
test('critical production files use profile configuration',()=>{for(const file of ['www/services/persistence/sqlite-bootstrap.js','www/services/persistence/sqlite/sqlite-counter-repository.js','www/data/company-config.js'])assert.match(fs.readFileSync(path.resolve(__dirname,'..',file),'utf8'),/appProfile/)});
if(!process.exitCode)console.log(`${passed} profile tests passed`);
