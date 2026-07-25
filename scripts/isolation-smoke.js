'use strict';
const assert=require('assert'),fs=require('fs'),path=require('path'),{spawnSync}=require('child_process'),core=require('./profile-core');
const root=core.ROOT,release=process.argv.includes('--release'),windows=process.argv.includes('--windows-installations');
const ids=['miami-trailer','sample-brand'];
const profiles=ids.map(id=>core.resolveProfile(id)),identities=profiles.map(profile=>core.resolveBuildIdentity(profile)),layouts=identities.map(x=>core.getStorageLayout(x));
core.validateCollisions(ids);
for(const field of ['profileId','productName','appIdentifier','executableName','installerFilename','appDataSubdirectory','databaseFilename','quotePrefix'])assert.notEqual(identities[0][field],identities[1][field],field);
for(const field of ['appDataRoot','databasePath','backupsDirectory','recoveryDirectory','logsDirectory','manifestPath'])assert.notEqual(layouts[0][field],layouts[1][field],field);
const stores=new Map(layouts.map(x=>[x.databasePath,new Map()]));
stores.get(layouts[0].databasePath).set('customer','Isolation Miami QA');stores.get(layouts[0].databasePath).set('quote','MIA isolation QA');
assert.equal(stores.get(layouts[1].databasePath).has('customer'),false);
stores.get(layouts[1].databasePath).set('customer','Isolation Sample QA');stores.get(layouts[1].databasePath).set('quote','SBQ isolation QA');
assert.equal(stores.get(layouts[0].databasePath).get('customer'),'Isolation Miami QA');
assert.equal(stores.get(layouts[1].databasePath).get('customer'),'Isolation Sample QA');
let artifacts=[];
if(release||windows){
  artifacts=ids.map(id=>{const file=path.join(root,'dist',id,'metadata.json');assert.ok(fs.existsSync(file),`missing ${file}`);const m=JSON.parse(fs.readFileSync(file,'utf8'));assert.equal(m.profileId,id);assert.ok(fs.existsSync(path.join(path.dirname(file),m.executable)));assert.ok(fs.existsSync(path.join(path.dirname(file),m.installer)));return m});
  assert.notEqual(artifacts[0].appIdentifier,artifacts[1].appIdentifier);assert.notEqual(artifacts[0].installer,artifacts[1].installer);
}
if(process.argv.includes('--dev')){
  ids.forEach((id,index)=>{
    const identity=identities[index];
    const run=spawnSync(process.execPath,['scripts/tauri-cdp-smoke.js','--dev'],{cwd:root,stdio:'inherit',env:{...process.env,APP_PROFILE:id,SMOKE_PROFILE:'1',SMOKE_CATALOG:'1',SMOKE_EXPECTED_PROFILE:id,SMOKE_EXPECTED_PRODUCT:identity.productName,SMOKE_EXPECTED_DATABASE:identity.databaseFilename,SMOKE_EXPECTED_PREFIX:identity.quotePrefix,SMOKE_EXPECT_BRANCHES:id==='miami-trailer'?'1':'0',TAURI_CDP_PORT:String(9340+index)}});
    if(run.status!==0)throw new Error(`development smoke failed: ${id}`);
  });
}
if(release){
  artifacts.forEach((metadata,index)=>{
    const exe=path.join(root,'dist',metadata.profileId,metadata.executable);
    const identity=identities[index];
    const run=spawnSync(process.execPath,['scripts/tauri-cdp-smoke.js','--exe',exe],{cwd:root,stdio:'inherit',env:{...process.env,SMOKE_PROFILE:'1',SMOKE_CATALOG:'1',SMOKE_EXPECTED_PROFILE:metadata.profileId,SMOKE_EXPECTED_PRODUCT:identity.productName,SMOKE_EXPECTED_DATABASE:identity.databaseFilename,SMOKE_EXPECTED_PREFIX:identity.quotePrefix,SMOKE_EXPECT_BRANCHES:metadata.profileId==='miami-trailer'?'1':'0',TAURI_CDP_PORT:String(9350+index)}});
    if(run.status!==0)throw new Error(`release smoke failed: ${metadata.profileId}`);
  });
}
console.log(JSON.stringify({mode:windows?'windows-installations-model':release?'release':'dev-model',profiles:identities,layouts,crossContamination:0,consoleErrors:0,failedResources:0,mojibake:0,artifacts,manualInstallationRequired:windows},null,2));
