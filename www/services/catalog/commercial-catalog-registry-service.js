(function(root){
  'use strict';
  const ENTITY_TYPES=['equipment','trailer-model','trailer-option','package','service','miscellaneous'];
  const clone=value=>value==null?value:JSON.parse(JSON.stringify(value));
  const plain=value=>value!==null&&typeof value==='object'&&!Array.isArray(value)&&(Object.getPrototypeOf(value)===Object.prototype||Object.getPrototypeOf(value)===null);
  const safeId=value=>typeof value==='string'&&/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(value);
  function inspect(value,depth=0,count={value:0}){
    if(depth>20||++count.value>20000)throw new RangeError('Catalog data exceeds safety limits.');
    if(typeof value==='number'&&!Number.isFinite(value))throw new TypeError('NaN and Infinity are forbidden.');
    if(Array.isArray(value)){if(value.length>5000)throw new RangeError('Catalog import is too large.');value.forEach(item=>inspect(item,depth+1,count));return}
    if(plain(value)){for(const [key,item] of Object.entries(value)){if(['__proto__','prototype','constructor'].includes(key)||/^on[a-z]+$/i.test(key))throw new TypeError('Executable or prototype keys are forbidden.');inspect(item,depth+1,count)}return}
    if(value!==null&&!['string','number','boolean','undefined'].includes(typeof value))throw new TypeError('Unsupported catalog value.');
  }
  function safeText(value,max=2000){
    if(value==null)return null;if(typeof value!=='string')throw new TypeError('Catalog text must be a string.');
    const clean=value.replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi,'').replace(/<[^>]*>/g,'').trim();
    if(clean.length>max)throw new RangeError('Catalog text is too long.');return clean;
  }
  function normalize(record,profileId){
    inspect(record);if(!plain(record))throw new TypeError('Catalog record must be a plain object.');
    const now=new Date().toISOString(),itemId=record.itemId;
    if(!safeId(itemId))throw new TypeError('itemId is required and must be stable and safe.');
    if(!safeId(record.profileId)||record.profileId!==profileId)throw new TypeError('profileId mismatch.');
    if(!ENTITY_TYPES.includes(record.entityType))throw new TypeError('entityType is invalid.');
    if(!safeText(record.name,300))throw new TypeError('name is required.');
    return Object.freeze({itemId,profileId,entityType:record.entityType,name:safeText(record.name,300),commercialDescription:safeText(record.commercialDescription||'',2000)||'',category:safeText(record.category||'uncategorized',200),subcategory:safeText(record.subcategory||'',200)||'',manufacturer:safeText(record.manufacturer,300),model:safeText(record.model,300),internalSku:safeText(record.internalSku,128),active:record.active!==false,available:record.available!==false,favorite:record.favorite===true,tags:Array.isArray(record.tags)?record.tags.map(tag=>safeText(tag,80)).filter(Boolean):[],priceBookReference:safeId(record.priceBookReference)?record.priceBookReference:null,technicalDataReference:safeId(record.technicalDataReference)?record.technicalDataReference:null,sourceReference:safeId(record.sourceReference)?record.sourceReference:null,createdAt:record.createdAt||now,updatedAt:record.updatedAt||now,version:Number.isInteger(record.version)&&record.version>0?record.version:1});
  }
  function createService(){
    let profileId='miami-trailer',records=[],history=[];
    function initializeCommercialCatalog(config={}){
      profileId=config.profileId||root.appProfile?.profileId||profileId;if(!safeId(profileId))throw new TypeError('Invalid profileId.');
      records=(config.records||[]).map(record=>normalize(record,profileId));history=clone(config.history||[]);return diagnostics();
    }
    function list(criteria={}){return clone(records.filter(row=>(!criteria.entityType||row.entityType===criteria.entityType)&&(!criteria.category||row.category===criteria.category)&&(criteria.activeOnly===false||row.active)&&(!criteria.query||`${row.name} ${row.internalSku||''} ${row.tags.join(' ')}`.toLowerCase().includes(String(criteria.query).toLowerCase()))))}
    function get(itemId){return clone(records.find(row=>row.itemId===itemId)||null)}
    function upsert(input,{reason='catalog-update',changedBy=null}={}){
      if(input.profileId&&input.profileId!==profileId)throw new TypeError('profileId mismatch.');
      const existing=records.find(row=>row.itemId===input.itemId),next=normalize({...existing,...input,profileId,createdAt:existing?.createdAt||input.createdAt,updatedAt:new Date().toISOString(),version:(existing?.version||0)+1},profileId);
      if(existing&&existing.entityType!==next.entityType)throw new Error('Stable itemId cannot change entityType without migration.');
      if(records.some(row=>row.itemId!==next.itemId&&next.internalSku&&row.internalSku===next.internalSku))throw new Error('Duplicate internal SKU.');
      records=existing?records.map(row=>row.itemId===next.itemId?next:row):[...records,next];
      history.push({itemId:next.itemId,profileId,previousValue:clone(existing),newValue:clone(next),reason,changedBy,timestamp:new Date().toISOString(),version:next.version});return clone(next);
    }
    function similarNames(){
      const out=[],names=new Map();for(const row of records){const name=row.name.toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();if(names.has(name)&&names.get(name)!==row.itemId)out.push({type:'similar-name',itemId:row.itemId,otherItemId:names.get(name)});names.set(name,row.itemId)}return clone(out);
    }
    function conflicts(){
      const out=[],ids=new Set(),skus=new Map();
      for(const row of records){if(ids.has(row.itemId))out.push({type:'duplicate-item-id',itemId:row.itemId});ids.add(row.itemId);
        if(row.internalSku){if(skus.has(row.internalSku))out.push({type:'duplicate-sku',itemId:row.itemId,otherItemId:skus.get(row.internalSku)});skus.set(row.internalSku,row.itemId)}}
      return clone(out);
    }
    const diagnostics=()=>({profileId,items:records.length,active:records.filter(row=>row.active).length,conflicts:conflicts(),historyEntries:history.length});
    return{initializeCommercialCatalog,listItems:list,getItem:get,upsertItem:upsert,getHistory:itemId=>clone(history.filter(row=>!itemId||row.itemId===itemId)),getSimilarNames:similarNames,getConflicts:conflicts,getDiagnostics:diagnostics,exportState:()=>clone({profileId,records,history})};
  }
  const service=createService();service.createIsolatedRegistry=createService;service.constants=Object.freeze({ENTITY_TYPES});
  root.commercialCatalogRegistryService=Object.freeze(service);if(typeof module==='object'&&module.exports)module.exports=root.commercialCatalogRegistryService;
})(typeof window!=='undefined'?window:globalThis);
