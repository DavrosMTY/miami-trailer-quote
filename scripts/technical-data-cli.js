'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto'),readline=require('readline');
const registry=require('../www/services/technical-data/profile-technical-data-registry-service.js');
const ROOT=path.resolve(__dirname,'..'),MAX_BYTES=5*1024*1024;
const arg=name=>{const i=process.argv.indexOf(name);return i<0?null:process.argv[i+1]},flag=name=>process.argv.includes(name);
const profileId=arg('--profile')||'miami-trailer',command=process.argv[2]||'validate';
function safeProfile(id){if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id))throw new Error('Invalid profileId');const dir=path.resolve(ROOT,'profiles',id);if(!dir.startsWith(path.resolve(ROOT,'profiles')+path.sep))throw new Error('Profile path traversal blocked');return dir}
const profile=safeProfile(profileId),technicalDir=path.join(profile,'technical-data'),indexFile=path.join(technicalDir,'registry-index.json');
function readJson(file){const stat=fs.statSync(file);if(stat.size>MAX_BYTES)throw new Error('Import file exceeds 5 MB');return JSON.parse(fs.readFileSync(file,'utf8'))}
const catalog=()=>({equipment:readJson(path.join(profile,'catalog','equipment.json')).items,trailer:readJson(path.join(profile,'catalog','trailers.json')).items,package:[]});
function load(){
  const index=fs.existsSync(indexFile)?readJson(indexFile):{records:[],sources:[]},cat=catalog();
  const service=registry.createIsolatedRegistry();service.initializeTechnicalDataRegistry({profileId,records:index.records||[],sources:index.sources||[],lastImport:index.lastImport||null,catalogTotals:{equipment:cat.equipment.length,trailer:cat.trailer.length,package:(index.packageIds||[]).length}});
  return{index,cat,service};
}
function template(kind,format){
  if(!['equipment','trailer','package','source'].includes(kind))throw new Error('Template type must be equipment, trailer, package, or source');
  if(!['json','csv'].includes(format))throw new Error('Template format must be json or csv');
  const base=kind==='source'?{sourceId:'',sourceType:'unknown',title:'',manufacturer:null,model:null,documentVersion:null,publishedAt:null,receivedAt:'',fileReference:null,pageReference:null,notes:null}:{schemaVersion:1,recordId:'',profileId,entityType:kind,entityId:'',technicalDataVersion:'1.0.0',status:'incomplete',provenance:{},verification:{status:'incomplete'}};
  const text=format==='json'?JSON.stringify([base],null,2)+'\n':Object.keys(base).map(csvSafe).join(',')+'\n'+Object.values(base).map(v=>csvSafe(typeof v==='object'?JSON.stringify(v):v??'')).join(',')+'\n';
  const output=arg('--output')||path.join(ROOT,'technical-data-output',`${kind}-template.${format}`);atomicWrite(safeOutput(output),text);console.log(`Template: ${output}`);
}
function csvSafe(value){let text=String(value??'');if(/^[=+\-@]/.test(text))text="'"+text;if(/[",\r\n]/.test(text))text='"'+text.replace(/"/g,'""')+'"';return text}
function safeOutput(file){const base=path.resolve(ROOT,'technical-data-output'),out=path.resolve(file);if(!out.startsWith(base+path.sep))throw new Error('Output must stay inside technical-data-output');return out}
function atomicWrite(file,text){fs.mkdirSync(path.dirname(file),{recursive:true});const temp=file+'.tmp-'+process.pid;fs.writeFileSync(temp,text,'utf8');fs.renameSync(temp,file)}
function validate(){
  const {index,cat,service}=load(),sources=new Map((index.sources||[]).map(x=>[x.sourceId,x])),ids=new Set([...cat.equipment,...cat.trailer].map(x=>x.id));let failures=[];
  for(const source of index.sources||[]){const result=service.validateSource(source);failures.push(...result.errors.map(message=>({sourceId:source.sourceId,message})))}
  for(const record of index.records||[]){const result=service.validateTechnicalDataRecord(record,{profileId,sources,catalogIds:ids});failures.push(...result.errors.map(message=>({recordId:record.recordId,message})))}
  failures.push(...service.getTechnicalDataConflicts());console.log(JSON.stringify({profileId,records:(index.records||[]).length,sources:(index.sources||[]).length,valid:!failures.length,failures},null,2));if(failures.length)process.exitCode=1;
}
function coverage(){console.log(JSON.stringify(load().service.getTechnicalDataCoverage(),null,2))}
function conflicts(){const rows=load().service.getTechnicalDataConflicts();console.log(JSON.stringify({profileId,count:rows.length,conflicts:rows},null,2));if(rows.length)process.exitCode=1}
function parseInput(file){if(!file)throw new Error('--input is required');const resolved=path.resolve(file);if(!resolved.startsWith(ROOT+path.sep))throw new Error('Import must stay inside repository');if(path.extname(file).toLowerCase()!=='.json')throw new Error('Import accepts JSON; CSV is available for templates and review workflows');return readJson(resolved)}
function previewImport(){
  const payload=parseInput(arg('--input')),records=Array.isArray(payload)?payload:payload.records||[],incomingSources=Array.isArray(payload.sources)?payload.sources:[],{index,cat,service}=load(),ids=new Set([...cat.equipment,...cat.trailer].map(x=>x.id)),sources=new Map([...(index.sources||[]),...incomingSources].map(x=>[x.sourceId,x])),errors=[];
  incomingSources.forEach(x=>errors.push(...service.validateSource(x).errors));records.forEach(x=>errors.push(...service.validateTechnicalDataRecord(x,{profileId,sources,catalogIds:ids}).errors));
  const existing=new Map((index.records||[]).map(x=>[`${x.entityType}:${x.entityId}:${x.technicalDataVersion}`,x])),conflicting=records.filter(x=>existing.has(`${x.entityType}:${x.entityId}:${x.technicalDataVersion}`));
  const report={profileId,dryRun:flag('--dry-run'),newRecords:records.filter(x=>!existing.has(`${x.entityType}:${x.entityId}:${x.technicalDataVersion}`)).length,replacedRecords:0,conflicts:conflicting.map(x=>x.recordId),sources:incomingSources.map(x=>x.sourceId),errors};
  console.log(JSON.stringify({preview:report},null,2));return{payload,records,incomingSources,index,report};
}
async function doImport(){
  const state=previewImport();if(state.report.errors.length||state.report.conflicts.length)throw new Error('Import blocked by validation or conflicts');if(flag('--dry-run'))return;
  if(!flag('--confirm')){if(!process.stdin.isTTY)throw new Error('Import requires --confirm in non-interactive mode');const rl=readline.createInterface({input:process.stdin,output:process.stdout}),answer=await new Promise(r=>rl.question('Type IMPORT to continue: ',r));rl.close();if(answer!=='IMPORT')throw new Error('Import cancelled')}
  const backup=indexFile+`.backup-${Date.now()}`,next={...state.index,lastImport:new Date().toISOString(),records:[...(state.index.records||[]),...state.records],sources:[...(state.index.sources||[]),...state.incomingSources],snapshots:[...(state.index.snapshots||[]),{createdAt:new Date().toISOString(),recordIds:(state.index.records||[]).map(x=>x.recordId)}]};
  if(fs.existsSync(indexFile))fs.copyFileSync(indexFile,backup);try{atomicWrite(indexFile,JSON.stringify(next,null,2)+'\n')}catch(error){if(fs.existsSync(backup))fs.copyFileSync(backup,indexFile);throw error}
  const reportFile=path.join(ROOT,'technical-data-output',`import-report-${Date.now()}.json`);atomicWrite(reportFile,JSON.stringify({...state.report,backup:path.relative(ROOT,backup),reportHash:crypto.createHash('sha256').update(JSON.stringify(state.report)).digest('hex')},null,2)+'\n');console.log(`Imported atomically. Report: ${reportFile}`);
}
function exportReview(){
  const {index,service}=load(),records=index.records||[],rows=records.map(r=>({recordId:r.recordId,entityType:r.entityType,entityId:r.entityId,version:r.technicalDataVersion,status:r.status,confidence:registry.confidenceFor?registry.confidenceFor({value:null,status:r.status}):'incomplete',missingFields:service.validateTechnicalDataRecord(r).missingFields.join('; '),sourceIds:[...new Set(Object.values(r.provenance||{}).map(x=>x?.sourceId||x).filter(x=>typeof x==='string'))].join('; ')}));
  const headers=Object.keys(rows[0]||{recordId:'',entityType:'',entityId:'',version:'',status:'',confidence:'',missingFields:'',sourceIds:''}),text=headers.join(',')+'\n'+rows.map(row=>headers.map(h=>csvSafe(row[h])).join(',')).join('\n')+'\n',output=arg('--output')||path.join(ROOT,'technical-data-output','technical-data-review.csv');atomicWrite(safeOutput(output),text);console.log(`Review: ${output}`);
}
(async()=>{if(command==='template')template(arg('--type')||'equipment',(arg('--format')||'json').toLowerCase());else if(command==='validate')validate();else if(command==='coverage')coverage();else if(command==='conflicts')conflicts();else if(command==='import')await doImport();else if(command==='export-review')exportReview();else throw new Error('Unknown technical-data command')})().catch(error=>{console.error(error.message);process.exit(1)});
