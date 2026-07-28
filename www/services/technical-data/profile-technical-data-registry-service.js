(function(root){
  'use strict';
  const SCHEMA_VERSION=1,ENTITY_TYPES=['equipment','trailer','package'];
  const STATES=['unverified','pending-review','verified','rejected','superseded','incomplete'];
  const SOURCE_TYPES=['manufacturer-datasheet','manufacturer-website-export','supplier-specification','internal-engineering-document','physically-verified','legacy-existing-data','profile-estimate','unknown'];
  const UNITS={in:['in',1,'dimension'],ft:['in',12,'dimension'],mm:['in',1/25.4,'dimension'],cm:['in',1/2.54,'dimension'],m:['in',100/2.54,'dimension'],lb:['lb',1,'weight'],oz:['lb',1/16,'weight'],kg:['lb',2.2046226218,'weight'],W:['W',1,'power'],kW:['W',1000,'power'],A:['A',1,'current'],'BTU/h':['BTU/h',1,'gas'],'kBTU/h':['BTU/h',1000,'gas'],gal:['gal',1,'capacity'],L:['gal',0.2641720524,'capacity'],inWC:['inWC',1,'pressure'],psi:['inWC',27.6799048425,'pressure'],kPa:['inWC',4.0146307866,'pressure']};
  const LIMITS={dimension:100000,weight:1000000,power:10000000,current:100000,gas:100000000,capacity:1000000,pressure:100000};
  const clone=v=>v==null?v:JSON.parse(JSON.stringify(v)),safeId=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(v);
  const plain=o=>o!==null&&typeof o==='object'&&!Array.isArray(o)&&(Object.getPrototypeOf(o)===Object.prototype||Object.getPrototypeOf(o)===null);
  function inspectSafe(value,depth=0,count={n:0}){
    if(depth>20||++count.n>20000)throw new RangeError('Technical data exceeds safety limits.');
    if(typeof value==='number'&&!Number.isFinite(value))throw new TypeError('NaN and Infinity are forbidden.');
    if(Array.isArray(value)){if(value.length>5000)throw new RangeError('Oversized technical data.');value.forEach(v=>inspectSafe(v,depth+1,count));}
    else if(plain(value))for(const [key,item] of Object.entries(value)){if(['__proto__','prototype','constructor'].includes(key)||/^on[a-z]+$/i.test(key))throw new TypeError('Executable or prototype keys are forbidden.');inspectSafe(item,depth+1,count);}
    else if(value!==null&&!['string','number','boolean','undefined'].includes(typeof value))throw new TypeError('Unsupported technical data value.');
  }
  function normalizeUnit(value,unit){
    if(value===null)return null;
    if(typeof value!=='number'||!Number.isFinite(value)||value<0)throw new TypeError('Technical value must be finite and non-negative; numeric strings are forbidden.');
    const row=UNITS[unit];if(!row)throw new TypeError('Unsupported technical unit.');
    const normalizedValue=value*row[1];if(!Number.isFinite(normalizedValue)||normalizedValue>LIMITS[row[2]])throw new RangeError('Technical value exceeds schema limit.');
    return Object.freeze({originalValue:value,originalUnit:unit,normalizedValue,normalizedUnit:row[0],domain:row[2]});
  }
  function walk(value,prefix='',mode='values',out=[]){
    if(value===null){if(mode==='missing')out.push(prefix);return out}
    if(typeof value!=='object'){if(mode==='values')out.push(prefix);return out}
    if(Array.isArray(value)){if(mode==='values'&&value.length)out.push(prefix);return out}
    for(const [key,item] of Object.entries(value)){if(['provenance','verification'].includes(key))continue;walk(item,prefix?`${prefix}.${key}`:key,mode,out)}return out;
  }
  const at=(obj,path)=>path.split('.').reduce((v,k)=>v?.[k],obj);
  const sourceFor=(record,path)=>record.provenance?.[path]?.sourceId||record.provenance?.sourceId||null;
  const stateFor=(record,path)=>record.verification?.[path]?.status||record.verification?.status||record.status||'incomplete';
  function validateSource(source){
    const errors=[];try{inspectSafe(source)}catch(e){errors.push(e.message)}
    if(!plain(source)||!safeId(source?.sourceId))errors.push('sourceId is required and must be safe.');
    if(!SOURCE_TYPES.includes(source?.sourceType))errors.push('sourceType is invalid.');
    if(typeof source?.fileReference==='string'&&(/^[a-z][a-z0-9+.-]*:/i.test(source.fileReference)||source.fileReference.includes('..')))errors.push('fileReference must be a safe local reference.');
    return{valid:!errors.length,errors};
  }
  function confidenceFor({value,status,source,derived=false,conflict=false}){
    if(conflict)return'manual-review';if(value==null)return'incomplete';if(derived)return'derived';
    if(source?.sourceType==='profile-estimate')return'profile-estimate';
    if(status==='verified'&&source&&!['legacy-existing-data','unknown'].includes(source.sourceType))return'verified-catalog';
    return['rejected','pending-review'].includes(status)?'manual-review':'incomplete';
  }
  function validateTechnicalDataRecord(record,context={}){
    const errors=[];try{inspectSafe(record)}catch(e){errors.push(e.message)}
    if(!plain(record))return{valid:false,errors:['Record must be a plain object.'],missingFields:[]};
    if(record.schemaVersion!==SCHEMA_VERSION)errors.push('Unsupported schemaVersion.');
    if(!safeId(record.recordId)||!safeId(record.entityId))errors.push('recordId and entityId must be safe IDs.');
    if(!ENTITY_TYPES.includes(record.entityType))errors.push('entityType is invalid.');
    if(!safeId(record.profileId)||context.profileId&&record.profileId!==context.profileId)errors.push('profileId mismatch.');
    if(!/^\d+\.\d+\.\d+$/.test(record.technicalDataVersion||''))errors.push('technicalDataVersion must be semantic.');
    if(!STATES.includes(record.status))errors.push('status is invalid.');
    if(context.catalogIds&&!context.catalogIds.has(record.entityId))errors.push('Unknown catalog entityId.');
    for(const path of walk(record)){const sourceId=sourceFor(record,path);if(!sourceId)errors.push(`Value without provenance: ${path}.`);else if(context.sources&&!context.sources.has(sourceId))errors.push(`Unknown source reference: ${sourceId}.`);
      if(stateFor(record,path)==='verified'){const v=record.verification?.[path]||record.verification||{};if(!sourceId||!v.verifiedBy||!v.verifiedAt||!v.verificationMethod)errors.push(`Verified value lacks verifier metadata: ${path}.`);}}
    return{valid:!errors.length,errors:[...new Set(errors)],missingFields:walk(record,'','missing')};
  }
  const parts=v=>String(v||'0.0.0').split('.').map(Number),compare=(a,b)=>{const x=parts(a),y=parts(b);for(let i=0;i<3;i++)if(x[i]!==y[i])return x[i]-y[i];return 0};
  function createService(){
    let profileId='miami-trailer',records=[],sources=[],initializedAt=null,lastImport=null,catalogTotals={};
    function initializeTechnicalDataRegistry(config={}){profileId=config.profileId||root.appProfile?.profileId||profileId;records=clone(config.records||root.appProfile?.technicalData?.records||[]);sources=clone(config.sources||root.appProfile?.technicalData?.sources||[]);catalogTotals=clone(config.catalogTotals||{});inspectSafe(records);inspectSafe(sources);initializedAt=new Date().toISOString();lastImport=config.lastImport||null;return getTechnicalDataDiagnostics()}
    const sourceMap=()=>new Map(sources.map(x=>[x.sourceId,x])),listTechnicalDataRecords=(filter={})=>clone(records.filter(r=>(!filter.entityType||r.entityType===filter.entityType)&&(!filter.status||r.status===filter.status)));
    function lookup(type,id){if(!safeId(id))return null;return clone(records.filter(r=>r.entityType===type&&r.entityId===id).sort((a,b)=>compare(b.technicalDataVersion,a.technicalDataVersion))[0]||null)}
    function getPackageTechnicalData(id){const r=lookup('package',id);return r&&r.active!==false&&r.completeness==='complete'&&r.status==='verified'?r:null}
    function getTechnicalDataConflicts(){
      const out=[],ids=new Map(),versions=new Map(),byId=new Map(records.map(r=>[r.recordId,r]));
      for(const r of records){if(ids.has(r.recordId))out.push({type:'duplicate-record-id',recordId:r.recordId});ids.set(r.recordId,r);const key=`${r.entityType}:${r.entityId}:${r.technicalDataVersion}`;if(versions.has(key))out.push({type:'duplicate-entity-version',recordId:r.recordId,otherRecordId:versions.get(key).recordId});else versions.set(key,r);
        validateTechnicalDataRecord(r,{profileId,sources:sourceMap()}).errors.forEach(message=>out.push({type:'validation',recordId:r.recordId,message}));if(r.supersededBy&&!byId.has(r.supersededBy))out.push({type:'invalid-superseded-chain',recordId:r.recordId});}
      for(const r of records){let cur=r,seen=new Set();while(cur?.supersededBy){if(seen.has(cur.recordId)){out.push({type:'circular-superseded-chain',recordId:r.recordId});break}seen.add(cur.recordId);cur=byId.get(cur.supersededBy)}}
      return clone(out);
    }
    function getTechnicalDataCoverage(){
      const conflicts=getTechnicalDataConflicts(),types={};for(const type of ENTITY_TYPES){const rows=records.filter(r=>r.entityType===type),total=catalogTotals[type]??rows.length,verified=rows.filter(r=>r.status==='verified').length,incomplete=rows.filter(r=>r.status==='incomplete'||walk(r,'','missing').length).length;
        types[type]={totalEntities:total,recordsCreated:rows.length,verifiedRecords:verified,incompleteRecords:incomplete,missingRecords:Math.max(0,total-new Set(rows.map(r=>r.entityId)).size),conflictingRecords:new Set(conflicts.filter(c=>rows.some(r=>r.recordId===c.recordId)).map(c=>c.recordId)).size,coveragePercentage:total?Math.round(new Set(rows.map(r=>r.entityId)).size*10000/total)/100:0,verifiedCoveragePercentage:total?Math.round(verified*10000/total)/100:0};}return{profileId,schemaVersion:SCHEMA_VERSION,dataVersion:records.map(r=>r.technicalDataVersion).sort(compare).at(-1)||null,lastImport,types};
    }
    function createTechnicalDataSnapshot(ids={}){const selected=records.filter(r=>(ids.equipmentIds||[]).includes(r.entityId)||ids.trailerId===r.entityId||(ids.packageIds||[]).includes(r.entityId));return{registrySchemaVersion:SCHEMA_VERSION,technicalDataVersion:selected.map(r=>r.technicalDataVersion).sort(compare).at(-1)||null,equipmentTechnicalSnapshots:clone(selected.filter(r=>r.entityType==='equipment')),trailerTechnicalSnapshot:clone(selected.find(r=>r.entityType==='trailer')||null),packageTechnicalSnapshots:clone(selected.filter(r=>r.entityType==='package')),sourceReferences:[...new Set(selected.flatMap(r=>walk(r).map(p=>sourceFor(r,p))).filter(Boolean))],createdAt:new Date().toISOString()}}
    function compareTechnicalDataVersions(a,b){return{order:compare(a?.technicalDataVersion,b?.technicalDataVersion),changedFields:[...new Set([...walk(a||{}),...walk(b||{})])].filter(p=>JSON.stringify(at(a,p))!==JSON.stringify(at(b,p)))}}
    function getTechnicalDataDiagnostics(){return{initialized:Boolean(initializedAt),initializedAt,profileId,recordCount:records.length,sourceCount:sources.length,coverage:getTechnicalDataCoverage(),conflicts:getTechnicalDataConflicts()}}
    return{initializeTechnicalDataRegistry,getEquipmentTechnicalData:id=>lookup('equipment',id),getTrailerTechnicalData:id=>lookup('trailer',id),getPackageTechnicalData,listTechnicalDataRecords,validateTechnicalDataRecord,validateSource,normalizeUnit,confidenceFor,getTechnicalDataCoverage,getTechnicalDataConflicts,createTechnicalDataSnapshot,compareTechnicalDataVersions,getTechnicalDataDiagnostics};
  }
  const service=createService();service.createIsolatedRegistry=createService;service.constants={SCHEMA_VERSION,ENTITY_TYPES,STATES,SOURCE_TYPES,UNITS};
  if(root.appProfile?.technicalData)service.initializeTechnicalDataRegistry({profileId:root.appProfile.profileId,records:root.appProfile.technicalData.records,sources:root.appProfile.technicalData.sources,lastImport:root.appProfile.technicalData.lastImport,catalogTotals:{equipment:root.appProfile.commercial?.equipment?.items?.length||0,trailer:root.appProfile.commercial?.trailers?.items?.length||0,package:root.appProfile.technicalData.packageIds?.length||0}});
  root.profileTechnicalDataRegistryService=Object.freeze(service);if(typeof module==='object'&&module.exports)module.exports=root.profileTechnicalDataRegistryService;
})(typeof window!=='undefined'?window:globalThis);
