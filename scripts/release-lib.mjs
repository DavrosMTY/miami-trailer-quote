import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync, spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
export const core = require('./profile-core');
export const ROOT = core.ROOT;
export const RELEASES = path.join(ROOT, 'dist', 'releases');
export const CHANNELS = ['development', 'qa', 'production'];
export function rejectProductionTestModes(options, env = process.env) {
  if (options.channel === 'production' && (env.TECHNICAL_CAPACITY_QA_FIXTURE || env.QA_TEST_ONLY_MODE)) {
    throw new Error('production rejects active QA fixtures and test-only modes');
  }
  return true;
}
export const SEMVER = /^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-([0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*))?(?:\+[0-9A-Za-z-]+(?:\.[0-9A-Za-z-]+)*)?$/;

export function parseArgs(argv) {
  const options = { skipTests:false, skipSmokes:false, dryRun:false, verbose:false, clean:false, allowDirty:false };
  const values = new Set(['profile','version','channel']);
  const flags = new Map([['skip-tests','skipTests'],['skip-smokes','skipSmokes'],['dry-run','dryRun'],['verbose','verbose'],['clean','clean'],['allow-dirty','allowDirty']]);
  for (let i=0;i<argv.length;i++) {
    const token=argv[i];
    if (!token.startsWith('--')) throw new Error(`Unexpected argument: ${token}`);
    const name=token.slice(2);
    if (values.has(name)) {
      const value=argv[++i];
      if (!value || value.startsWith('--')) throw new Error(`--${name} requires a value`);
      options[name]=value;
    } else if (flags.has(name)) options[flags.get(name)]=true;
    else throw new Error(`Unknown option: --${name}`);
  }
  return options;
}

export function validateOptions(o) {
  rejectProductionTestModes(o);
  if (!o.profile) throw new Error('--profile is required');
  if (path.isAbsolute(o.profile)||o.profile.includes('/')||o.profile.includes('\\')||o.profile.includes('..')||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(o.profile)) throw new Error('profile must be a safe profile id');
  if (!SEMVER.test(o.version||'')) throw new Error('--version must be valid SemVer');
  if (!CHANNELS.includes(o.channel)) throw new Error(`--channel must be one of: ${CHANNELS.join(', ')}`);
  if (o.channel==='production'&&(o.skipTests||o.skipSmokes)) throw new Error('production requires tests and smokes');
  if (o.channel==='production'&&o.allowDirty) throw new Error('production rejects --allow-dirty');
  if (o.profile==='sample-brand'&&!['development','qa'].includes(o.channel)) throw new Error('sample-brand is restricted to development or qa');
  return o;
}

export function slash(value){return value.split(path.sep).join('/')}
export function rel(base,file){const value=slash(path.relative(base,file));if(!value||value.startsWith('../')||path.isAbsolute(value))throw new Error('deliverable path escapes release');return value}
export function safeReleasePath(profile,version,channel) {
  for(const value of [profile,version,channel]) if(path.isAbsolute(value)||value.includes('/')||value.includes('\\')||value.includes('..')) throw new Error('unsafe release path');
  const base=path.resolve(RELEASES), out=path.resolve(base,profile,version,channel);
  if(!out.startsWith(base+path.sep)) throw new Error('release path escapes dist/releases');
  let cursor=out;
  while(cursor.startsWith(base)){if(fs.existsSync(cursor)&&fs.lstatSync(cursor).isSymbolicLink())throw new Error(`symlink forbidden in release path: ${cursor}`);if(cursor===base)break;cursor=path.dirname(cursor)}
  return out;
}
export function readJson(file){return JSON.parse(fs.readFileSync(file,'utf8'))}
export function writeJson(file,value){fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,JSON.stringify(value,null,2)+'\n','utf8')}
export function sha256(file){return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')}
export function git(args, fallback='unknown'){try{return execFileSync('git',args,{cwd:ROOT,encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim()}catch{return fallback}}
export function commandVersion(command,args=[]){try{return execFileSync(command,args,{cwd:ROOT,encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim().split(/\r?\n/)[0]}catch{return 'unavailable'}}
export function redact(text){
  let result=String(text).replace(/[A-Za-z]:\\Users\\[^\\\s]+/gi,'<USER_HOME>').replace(/\/home\/[^/\s]+/g,'<USER_HOME>');
  for(const key of Object.keys(process.env))if(/TOKEN|SECRET|PASSWORD|API_KEY/i.test(key)&&process.env[key])result=result.split(process.env[key]).join('<REDACTED>');
  return result;
}
export function run(command,args,{capture=false,env={}}={}){
  const useCmd=process.platform==='win32'&&command==='npm.cmd';
  const r=spawnSync(useCmd?'cmd.exe':command,useCmd?['/d','/s','/c','npm.cmd',...args]:args,{cwd:ROOT,encoding:'utf8',stdio:capture?'pipe':'inherit',env:{...process.env,...env},shell:false});
  if(r.error)throw r.error;
  if(r.status!==0){const detail=redact([r.stdout,r.stderr].filter(Boolean).join('\n')).trim();throw new Error(`${command} ${args.join(' ')} failed with exit ${r.status}${detail?`\n${detail}`:''}`)}
  return capture?redact(r.stdout||''):'';
}
export function snapshot(files){
  const capture=file=>{
    if(!fs.existsSync(file))return {file,kind:'missing'};
    const stat=fs.lstatSync(file);if(stat.isSymbolicLink())throw new Error(`temporary overlay symlink is forbidden: ${file}`);
    if(stat.isDirectory())return {file,kind:'directory',children:fs.readdirSync(file).map(name=>capture(path.join(file,name)))};
    return {file,kind:'file',data:fs.readFileSync(file)};
  };
  return files.map(capture);
}
export function restore(items){
  const apply=item=>{fs.rmSync(item.file,{force:true,recursive:true});if(item.kind==='file'){fs.mkdirSync(path.dirname(item.file),{recursive:true});fs.writeFileSync(item.file,item.data)}else if(item.kind==='directory'){fs.mkdirSync(item.file,{recursive:true});for(const child of item.children)apply(child)}};
  for(const item of items)apply(item);
}
export function profileVersions(profile){
  return {catalog:profile.catalogVersion||profile.commercial?.catalogVersion||'unknown',branding:profile.brandingVersion||profile.branding?.version||'unknown',rules:profile.businessRulesVersion||profile.businessRules?.version||'unknown',documents:profile.documentsVersion||profile.documents?.version||'unknown'};
}
