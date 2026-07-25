'use strict';
const assert=require('assert');const {spawnSync}=require('child_process');const path=require('path');const core=require('./profile-core');
const dev=process.argv.includes('--dev');const profile=core.resolveProfile(process.env.APP_PROFILE||'miami-trailer');
assert.equal(profile.profileId,'miami-trailer');assert.equal(profile.productName,'Miami Trailer Quote');assert.equal(profile.appIdentifier,'com.miamitrailer.quote');assert.equal(profile.databaseFilename,'miami-trailer-quote.sqlite3');assert.equal(profile.quotePrefix,'MIA');assert.equal(profile.features.backups,true);assert.ok(profile.contact.branches.length);
const command=dev?'app:smoke:dev':'app:smoke:release';
const result=spawnSync('npm.cmd',['run',command],{cwd:path.resolve(__dirname,'..'),stdio:'inherit',shell:true,env:{...process.env,SMOKE_PROFILE:'1'}});
if(result.status!==0)process.exit(result.status||1);
console.log(JSON.stringify({profile:profile.profileId,productName:profile.productName,appIdentifier:profile.appIdentifier,databaseFilename:profile.databaseFilename,quotePrefix:profile.quotePrefix,sqliteExpected:true,features:true,contact:true,mode:dev?'dev':'release'},null,2));
