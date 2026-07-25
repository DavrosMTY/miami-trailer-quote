'use strict';
const assert=require('assert'),{spawnSync}=require('child_process'),path=require('path'),core=require('./profile-core');
const dev=process.argv.includes('--dev'),p=core.resolveProfile(process.env.APP_PROFILE||'miami-trailer'),s=core.validateCommercial(p);
assert.equal(p.profileId,'miami-trailer');assert.ok(s.trailers>0&&s.equipment>0);
const r=spawnSync('npm.cmd',['run',dev?'app:smoke:dev':'app:smoke:release'],{cwd:path.resolve(__dirname,'..'),stdio:'inherit',shell:true,env:{...process.env,SMOKE_PROFILE:'1',SMOKE_CATALOG:'1'}});
if(r.status!==0)process.exit(r.status||1);console.log(JSON.stringify({profile:p.profileId,catalogVersion:s.catalogVersion,trailers:s.trailers,equipment:s.equipment,currency:s.currency,mode:dev?'dev':'release'},null,2));
