'use strict';
const assert=require('assert');const {spawnSync}=require('child_process');const path=require('path');const core=require('./profile-core');
const dev=process.argv.includes('--dev'),p=core.resolveProfile(process.env.APP_PROFILE||'miami-trailer');core.validateBrandAssets(p);
assert.equal(p.branding.companyDisplayName,'Miami Food Trailer Company');assert.match(p.branding.primaryColor,/^#[0-9a-f]{6}$/i);
const command=dev?'app:smoke:dev':'app:smoke:release';
const r=spawnSync('npm.cmd',['run',command],{cwd:path.resolve(__dirname,'..'),stdio:'inherit',shell:true,env:{...process.env,SMOKE_PROFILE:'1',SMOKE_BRANDING:'1'}});
if(r.status!==0)process.exit(r.status||1);console.log(JSON.stringify({profile:p.profileId,branding:p.branding.companyDisplayName,primary:p.branding.primaryColor,assets:true,mode:dev?'dev':'release'},null,2));
