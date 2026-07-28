(function(root){
  'use strict';
  const PRICE_TYPES=['acquisitionCost','supplierPrice','marketReference','companyListPrice','minimumAllowedPrice','suggestedSellingPrice','promotionalPrice','customQuotePrice','provisionalEstimate','existingLegacyPrice','shippingEstimate','handling','installation','contingency','estimatedLandedCost'];
  const STATUSES=['confirmed-internal','supplier-reference','market-reference','provisional-estimate','pending-review','superseded','inactive'];
  const PRIORITY=['customQuotePrice','promotionalPrice','companyListPrice','suggestedSellingPrice','provisionalEstimate','existingLegacyPrice'];
  const CURRENCIES=['USD','CAD','MXN','EUR'];
  const clone=value=>value==null?value:JSON.parse(JSON.stringify(value)),safeId=value=>typeof value==='string'&&/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(value);
  const date=value=>value==null||value===''?null:(Number.isNaN(Date.parse(value))?null:new Date(value).toISOString());
  function finite(value,label,{allowNegative=false}={}){if(typeof value!=='number'||!Number.isFinite(value)||(!allowNegative&&value<0))throw new TypeError(`${label} must be finite${allowNegative?'':' and non-negative'}.`);return value}
  function calculateMarkup(cost,sellingPrice){finite(cost,'cost');finite(sellingPrice,'sellingPrice');if(cost<=0||sellingPrice<cost)return 0;return(sellingPrice-cost)/cost*100}
  function calculateMargin(cost,sellingPrice){finite(cost,'cost');finite(sellingPrice,'sellingPrice');if(sellingPrice<=0||sellingPrice<cost)return 0;return(sellingPrice-cost)/sellingPrice*100}
  function sellingFromMarkup(cost,percent){finite(cost,'cost');finite(percent,'markup percent');return cost*(1+percent/100)}
  function sellingFromMargin(cost,percent){finite(cost,'cost');finite(percent,'margin percent');if(percent>=100)throw new RangeError('Margin must be below 100%.');return cost/(1-percent/100)}
  function sanitizeUrl(value){if(value==null||value==='')return null;if(typeof value!=='string'||value.length>2048||!/^(https?):\/\/[^\s]+$/i.test(value))throw new TypeError('Source URL must be safe http(s) text.');return value.replace(/[<>"'`]/g,'')}
  function validate(record,context={}){
    const errors=[];if(!record||Object.getPrototypeOf(record)!==Object.prototype)return{valid:false,errors:['Price record must be a plain object.']};
    if(!safeId(record.priceRecordId)||!safeId(record.itemId)||!safeId(record.profileId))errors.push('priceRecordId, itemId, and profileId must be safe IDs.');
    if(context.profileId&&record.profileId!==context.profileId)errors.push('profile mismatch.');
    if(context.itemIds&&!context.itemIds.has(record.itemId))errors.push('itemId does not exist.');
    if(!PRICE_TYPES.includes(record.priceType))errors.push('priceType is invalid.');
    if(!STATUSES.includes(record.status))errors.push('status is invalid.');
    if(typeof record.amount!=='number'||!Number.isFinite(record.amount)||record.amount<0)errors.push('amount must be finite and non-negative.');
    if(!CURRENCIES.includes(record.currency))errors.push('currency is invalid.');
    if(record.sourceId&&!safeId(record.sourceId))errors.push('sourceId is invalid.');if(context.sourceIds&&record.sourceId&&!context.sourceIds.has(record.sourceId))errors.push('sourceId does not exist.');
    if(record.priceType==='marketReference'&&record.status==='confirmed-internal')errors.push('market price cannot be confirmed-internal.');
    if(record.referenceScope==='category-range'&&record.exactModel===true)errors.push('category range cannot be an exact model.');
    if(record.effectiveFrom&&record.effectiveUntil&&Date.parse(record.effectiveFrom)>Date.parse(record.effectiveUntil))errors.push('effective period is invalid.');
    try{sanitizeUrl(record.sourceUrl)}catch(error){errors.push(error.message)}return{valid:!errors.length,errors};
  }
  function createService(){
    let profileId='miami-trailer',records=[],history=[],sources=[];
    function initializePriceBook(config={}){profileId=config.profileId||root.appProfile?.profileId||profileId;records=clone(config.records||[]);history=clone(config.history||[]);sources=clone(config.sources||[]);return diagnostics()}
    function normalize(input,existing){
      const now=new Date().toISOString(),record={...existing,...clone(input),profileId,priceRecordId:input.priceRecordId||existing?.priceRecordId,itemId:input.itemId||existing?.itemId,capturedAt:date(input.capturedAt||existing?.capturedAt)||now,effectiveFrom:date(input.effectiveFrom??existing?.effectiveFrom),effectiveUntil:date(input.effectiveUntil??existing?.effectiveUntil),taxIncluded:input.taxIncluded===true,shippingIncluded:input.shippingIncluded===true,installationIncluded:input.installationIncluded===true,region:input.region||null,confidence:input.confidence||input.status,notes:input.notes||null,sourceUrl:sanitizeUrl(input.sourceUrl??existing?.sourceUrl),version:(existing?.version||0)+1};const result=validate(record,{profileId});if(!result.valid)throw new Error(result.errors.join(' '));return record;
    }
    function setPrice(input,{reason='price-update',changedBy=null}={}){
      const existing=records.find(row=>row.priceRecordId===input.priceRecordId),next=normalize(input,existing);
      records=existing?records.map(row=>row.priceRecordId===next.priceRecordId?next:row):[...records,next];
      history.push({priceRecordId:next.priceRecordId,itemId:next.itemId,profileId,previousValue:existing?.amount??null,newValue:next.amount,reason,source:next.sourceId||null,timestamp:new Date().toISOString(),changedBy,version:next.version});return clone(next);
    }
    const active=(row,at)=>row.status!=='inactive'&&row.status!=='superseded'&&(!row.effectiveFrom||Date.parse(row.effectiveFrom)<=at)&&(!row.effectiveUntil||Date.parse(row.effectiveUntil)>=at);
    function resolve(itemId,{at=new Date(),customQuotePrice=null}={}){
      if(customQuotePrice!=null)return{amount:finite(customQuotePrice,'customQuotePrice'),priceType:'customQuotePrice',status:'confirmed-internal',source:'quote-override'};
      const time=at instanceof Date?at.getTime():Date.parse(at),available=records.filter(row=>row.itemId===itemId&&active(row,time));
      for(const priceType of PRIORITY){const row=available.filter(value=>value.priceType===priceType).sort((a,b)=>Date.parse(b.effectiveFrom||b.capturedAt)-Date.parse(a.effectiveFrom||a.capturedAt))[0];if(row)return clone(row)}return null;
    }
    function landedCost(itemId,components={},taxConfig={}){
      const supplier=components.supplierPrice??records.find(row=>row.itemId===itemId&&row.priceType==='supplierPrice'&&row.status!=='inactive')?.amount;
      if(supplier==null)return null;const subtotal=['supplierPrice','shippingEstimate','handling','installation','contingency'].reduce((sum,key)=>sum+finite(key==='supplierPrice'?supplier:(components[key]||0),key),0),taxRate=taxConfig.enabled?finite(taxConfig.ratePercent||0,'tax rate')/100:0;
      return{itemId,amount:subtotal+(subtotal*taxRate),currency:components.currency||'USD',priceType:'estimatedLandedCost',status:'provisional-estimate',taxConfigured:taxConfig.enabled===true,disclaimer:'Estimate only; not an invoice or confirmed cost.'};
    }
    function applyAdjustment(base,adjustment={}){finite(base,'base price');if(adjustment.mode==='markup')return sellingFromMarkup(base,adjustment.value);if(adjustment.mode==='margin')return sellingFromMargin(base,adjustment.value);if(adjustment.mode==='fixed')return Math.max(0,base+finite(adjustment.value,'fixed adjustment',{allowNegative:true}));if(adjustment.mode==='final')return finite(adjustment.value,'final price');return base}
    function conflicts(){
      const out=[],ids=new Set(),byId=new Map(records.map(row=>[row.priceRecordId,row]));
      for(const row of records){if(ids.has(row.priceRecordId))out.push({type:'duplicate-price-id',priceRecordId:row.priceRecordId});ids.add(row.priceRecordId);validate(row,{profileId,sourceIds:new Set(sources.map(source=>source.sourceId))}).errors.forEach(message=>out.push({type:'validation',priceRecordId:row.priceRecordId,message}));
        const peers=records.filter(other=>other!==row&&other.itemId===row.itemId&&other.priceType===row.priceType&&other.status==='confirmed-internal'&&row.status==='confirmed-internal');if(peers.length)out.push({type:'two-current-internal-prices',priceRecordId:row.priceRecordId});
        if(row.supersededBy&&!byId.has(row.supersededBy))out.push({type:'invalid-superseded-chain',priceRecordId:row.priceRecordId})}
      return clone(out);
    }
    function coverage(itemIds=[]){const ids=[...new Set(itemIds.length?itemIds:records.map(row=>row.itemId))],now=Date.now(),count=predicate=>ids.filter(id=>records.some(row=>row.itemId===id&&predicate(row))).length,priced=ids.filter(id=>resolve(id)).length;return{profileId,totalItems:ids.length,confirmedInternalPrice:count(row=>row.status==='confirmed-internal'),provisionalPrice:count(row=>row.status==='provisional-estimate'),marketReference:count(row=>row.status==='market-reference'),missingPrice:ids.length-priced,knownCost:count(row=>['acquisitionCost','supplierPrice'].includes(row.priceType)),unknownCost:ids.length-count(row=>['acquisitionCost','supplierPrice'].includes(row.priceType)),knownSource:count(row=>Boolean(row.sourceId)),expiredReview:count(row=>row.effectiveUntil&&Date.parse(row.effectiveUntil)<now),coveragePercentage:ids.length?Math.round(priced*10000/ids.length)/100:0}}
    function researchQueue(itemIds=[]){return itemIds.map(itemId=>{const current=resolve(itemId),rows=records.filter(row=>row.itemId===itemId);return{itemId,currentPrice:current?.amount??null,priceStatus:current?.status||'missing',lastReviewed:rows.map(row=>row.capturedAt).sort().at(-1)||null,sourceState:rows.some(row=>row.sourceId)?'known':'missing',needsMarketResearch:!rows.some(row=>row.status==='market-reference'),priority:current?'normal':'high'}})}
    const diagnostics=()=>({profileId,records:records.length,sources:sources.length,history:history.length,conflicts:conflicts()});
    return{initializePriceBook,setPrice,resolvePrice:resolve,calculateEstimatedLandedCost:landedCost,calculateMarkup,calculateMargin,sellingPriceFromMarkup:sellingFromMarkup,sellingPriceFromMargin:sellingFromMargin,applyAdjustment,validatePriceRecord:validate,getHistory:itemId=>clone(history.filter(row=>!itemId||row.itemId===itemId)),getCoverage:coverage,getConflicts:conflicts,getResearchQueue:researchQueue,getDiagnostics:diagnostics,exportState:()=>clone({profileId,records,history,sources})};
  }
  const service=createService();service.createIsolatedPriceBook=createService;service.constants=Object.freeze({PRICE_TYPES,STATUSES,PRIORITY,CURRENCIES});
  root.profilePriceBookService=Object.freeze(service);if(typeof module==='object'&&module.exports)module.exports=root.profilePriceBookService;
})(typeof window!=='undefined'?window:globalThis);
