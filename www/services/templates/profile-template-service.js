(function profileTemplateServiceModule(root){
  'use strict';
  const MAX_ITEMS=100,ID=/^[a-z0-9]+(?:-[a-z0-9]+)*$/,clone=v=>JSON.parse(JSON.stringify(v??null));
  const clean=(v,n=500)=>String(v??'').replace(/[\u0000-\u001f\u007f<>]/g,' ').trim().slice(0,n);
  const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  const catalog=()=>root.profileCatalogService,pricing=()=>root.profilePricingService;
  const source=()=>root.appProfile?.commercial?.templates||{items:[]};
  function validateTemplate(t){
    const errors=[];
    if(!t||typeof t!=='object'||Array.isArray(t))return {valid:false,errors:['template must be an object']};
    if(t.schemaVersion!==1)errors.push('unsupported schemaVersion');
    if(t.templateVersion!==1)errors.push('unsupported templateVersion');
    if(!ID.test(t.templateId||''))errors.push('invalid templateId');
    if(t.profileId!==root.appProfile.profileId)errors.push('profileId mismatch');
    for(const key of ['name','shortDescription','businessConcept','source'])if(!clean(t[key],200))errors.push(`missing ${key}`);
    if(own(t,'price')||own(t,'unitPrice')||own(t,'total'))errors.push('template prices are forbidden');
    if(!Array.isArray(t.equipmentItems)||t.equipmentItems.length>MAX_ITEMS)errors.push('invalid equipmentItems');
    const seen=new Set();
    for(const item of Array.isArray(t.equipmentItems)?t.equipmentItems:[]){
      if(!item||!ID.test(item.equipmentId||'')||seen.has(item.equipmentId))errors.push('invalid or duplicate equipmentId');
      seen.add(item?.equipmentId);
      const entry=catalog().getEquipmentById(item?.equipmentId);
      if(!entry||entry.active===false)errors.push(`unavailable equipment ${item?.equipmentId}`);
      if(!Number.isInteger(item?.quantity)||item.quantity<1||item.quantity>Math.min(99,entry?.maxQty||99))errors.push(`invalid quantity ${item?.equipmentId}`);
      if(typeof item?.required!=='boolean'||typeof item?.removable!=='boolean')errors.push(`invalid flags ${item?.equipmentId}`);
      if(own(item||{},'price')||own(item||{},'unitPrice'))errors.push('equipment prices are forbidden');
    }
    for(const id of t.recommendedTrailerIds||[])if(!ID.test(id)||!catalog().getTrailerById(id))errors.push(`invalid trailer ${id}`);
    if(t.defaultTrailerId&&(!(t.recommendedTrailerIds||[]).includes(t.defaultTrailerId)||!catalog().getTrailerById(t.defaultTrailerId)))errors.push('invalid defaultTrailerId');
    return {valid:errors.length===0,errors:[...new Set(errors)]};
  }
  function all(){
    const ids=new Set(),rows=[];
    for(const raw of source().items||[]){const t=clone(raw),result=validateTemplate(t);if(ids.has(t.templateId))result.errors.push('duplicate templateId');ids.add(t.templateId);if(result.errors.length&&t.active)continue;t.validation=result;rows.push(t)}
    return rows;
  }
  function listTemplates(criteria={}){
    const q=clean(criteria.query,120).toLowerCase(),status=criteria.status||'active';
    return all().filter(t=>status==='all'||(status==='active'?t.active:t.active===false))
      .filter(t=>!criteria.businessConcept||t.businessConcept===criteria.businessConcept)
      .filter(t=>!criteria.trailerId||(t.recommendedTrailerIds||[]).includes(criteria.trailerId))
      .filter(t=>!q||[t.name,t.shortDescription,t.businessConcept,...(t.tags||[]),...(t.recommendedTrailerIds||[]).map(id=>catalog().getTrailerById(id)?.name)].join(' ').toLowerCase().includes(q))
      .sort((a,b)=>(a.sortOrder||0)-(b.sortOrder||0)).map(clone);
  }
  function getTemplateById(id){if(!ID.test(String(id||'')))return null;return listTemplates({status:'all'}).find(t=>t.templateId===id)||null}
  function resolvedItem(spec){
    const item=catalog().getEquipmentById(spec.equipmentId),p=pricing().getEquipmentPrice(spec.equipmentId);
    if(!item||item.active===false||!p)throw new Error(`Template equipment is unavailable: ${clean(spec.equipmentId,128)}`);
    return {equipmentId:item.id,quantity:spec.quantity,required:spec.required,removable:spec.removable,reason:clean(spec.reason),categoryId:item.categoryId,name:item.name,unitPriceCents:p.cents,subtotalCents:p.cents*spec.quantity,snapshot:clone(item),origin:'template-provided',userModified:false};
  }
  function previewTemplate(templateId,currentState={}){
    const template=getTemplateById(templateId);if(!template||!template.active)throw new Error('Template is unavailable for this profile.');
    const trailerId=currentState.trailer?.trailerId||template.defaultTrailerId||template.recommendedTrailerIds?.[0]||null;
    const trailer=trailerId?catalog().getTrailerById(trailerId):null,trailerPrice=trailerId?pricing().getTrailerBasePrice(trailerId):null;
    const equipmentItems=template.equipmentItems.map(resolvedItem);
    const features=(template.additionalFeatures||[]).map(x=>{const id=typeof x==='string'?x:x.featureId,item=catalog().listAdditionalFeatures().find(v=>v.id===id),p=pricing().getFeaturePrice(id);return item&&p?{...clone(item),unitPrice:p.decimal,price:p.decimal}:null}).filter(Boolean);
    const result=root.quoteCalculationEngine.calculateQuote({basePrice:(trailerPrice?.cents||0)/100,equipment:equipmentItems.map(x=>({active:true,quantity:x.quantity,unitPrice:x.unitPriceCents/100})),additionalFeatures:features,labor:[],delivery:[],fees:[],discounts:[]},{currency:root.appProfile.currency,...root.businessRulesService.getQuoteRules()?.rules});
    return {template:clone(template),trailer:clone(trailer),equipmentItems,additionalFeatures:features,estimatedPrice:result.finalTotal,currency:root.appProfile.currency,warnings:clone(template.warnings||[]),editableFields:['trailer','equipment','quantities','pricing adjustment','notes']};
  }
  function applyTemplate(templateId,quoteState={},options={}){
    const preview=previewTemplate(templateId,quoteState),next=clone(quoteState),previous=next.template||{},mode=options.mode||(!previous.templateId?'replace':'merge');
    if(!['replace','merge'].includes(mode))throw new Error('Application mode must be replace or merge.');
    next.equipment=next.equipment||{items:[]};next.equipment.items=Array.isArray(next.equipment.items)?next.equipment.items:[];
    if(mode==='replace'&&previous.templateId)next.equipment.items=next.equipment.items.filter(x=>x.origin!=='template-provided'||x.userModified);
    for(const incoming of preview.equipmentItems){const existing=next.equipment.items.find(x=>x.equipmentId===incoming.equipmentId);if(!existing&&!(previous.removedItemIds||[]).includes(incoming.equipmentId))next.equipment.items.push(incoming)}
    if(preview.template.defaultTrailerId&&(!next.trailer?.trailerId||options.replaceTrailer)){next.trailer=next.trailer||{};next.trailer.trailerId=preview.template.defaultTrailerId;next.trailer.snapshot=clone(preview.trailer);next.trailer.basePriceCents=pricing().getTrailerBasePrice(preview.template.defaultTrailerId).cents}
    const supplied=preview.equipmentItems.map(x=>x.equipmentId);
    next.template={templateId:preview.template.templateId,templateName:preview.template.name,templateVersion:preview.template.templateVersion,appliedAt:new Date().toISOString(),applicationMode:mode,sourceProfileId:preview.template.profileId,providedItemIds:supplied,modifiedItemIds:next.equipment.items.filter(x=>x.userModified).map(x=>x.equipmentId),removedItemIds:previous.removedItemIds||[],snapshot:clone(preview.template)};
    next.notes=next.notes||preview.template.defaultNotes||'';return next;
  }
  function removeTemplate(quoteState={},options={}){
    const next=clone(quoteState),mode=options.mode||'keep';
    if(!['keep','remove-unchanged'].includes(mode))throw new Error('Removal mode must be keep or remove-unchanged.');
    if(mode==='remove-unchanged'&&Array.isArray(next.equipment?.items))next.equipment.items=next.equipment.items.filter(x=>x.origin!=='template-provided'||x.userModified);
    if(Array.isArray(next.equipment?.items))next.equipment.items=next.equipment.items.map(x=>({...x,origin:'user-added',userModified:false}));
    next.template=null;return next;
  }
  function getTemplateDiagnostics(){const rows=all(),errors=rows.flatMap(t=>(t.validation?.errors||[]).map(error=>({templateId:t.templateId,error})));return {profileId:root.appProfile.profileId,total:rows.length,active:rows.filter(x=>x.active).length,errors}}
  root.profileTemplateService=Object.freeze({listTemplates,getTemplateById,validateTemplate,previewTemplate,applyTemplate,removeTemplate,getTemplateDiagnostics});
  if(typeof module!=='undefined'&&module.exports)module.exports=root.profileTemplateService;
})(typeof window!=='undefined'?window:globalThis);
