import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { RELEASES,readJson,safeReleasePath,ROOT } from './release-lib.mjs';
const [command,...args]=process.argv.slice(2);
function arg(name){const i=args.indexOf(`--${name}`);return i>=0?args[i+1]:null}
function manifests(){
  const found=[];if(!fs.existsSync(RELEASES))return found;
  const walk=dir=>{for(const e of fs.readdirSync(dir,{withFileTypes:true})){const full=path.join(dir,e.name);if(e.isSymbolicLink())continue;if(e.isDirectory())walk(full);else if(e.name==='release-manifest.json')found.push(full)}};walk(RELEASES);return found;
}
function select(){
  const profile=arg('profile'),version=arg('version'),channel=arg('channel');
  return manifests().map(file=>({file,data:readJson(file)})).filter(x=>(!profile||x.data.profileId===profile)&&(!version||x.data.appVersion===version)&&(!channel||x.data.channel===channel)).sort((a,b)=>b.data.appVersion.localeCompare(a.data.appVersion));
}
try{
  if(command==='list')for(const x of select())console.log(`${x.data.profileId}\t${x.data.appVersion}\t${x.data.channel}\t${x.data.approvalStatus}`);
  else if(command==='show'){const x=select()[0];if(!x)throw new Error('release not found');console.log(JSON.stringify(x.data,null,2))}
  else if(command==='clean'){const p=arg('profile'),v=arg('version'),c=arg('channel');if(!p||!v||!c)throw new Error('clean requires --profile --version --channel');const dir=safeReleasePath(p,v,c);if(fs.existsSync(path.join(dir,'release-manifest.json'))&&readJson(path.join(dir,'release-manifest.json')).approvalStatus==='APPROVED')throw new Error('refusing to clean APPROVED release');fs.rmSync(dir,{recursive:true,force:true});console.log(`Cleaned ${path.relative(ROOT,dir)}`)}
  else if(command==='smoke'||command==='integrity'){const x=select()[0];if(!x)throw new Error('release not found');const mode=command==='smoke'?'profile':'integrity',extra=mode==='profile'?['--profile',x.data.profileId]:[];const r=spawnSync(process.execPath,['scripts/release-smoke.mjs',mode,...extra,'--release-dir',path.dirname(x.file)],{cwd:ROOT,stdio:'inherit'});if(r.status!==0)process.exit(r.status)}
  else throw new Error('command must be list, show, clean, smoke, or integrity');
}catch(error){console.error(error.message);process.exit(1)}
