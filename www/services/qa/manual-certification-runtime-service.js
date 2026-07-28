(function(root){
  'use strict';
  const KEY='qa_technical_capacity_manual_fixture';
  const TYPE='technical-capacity-manual-certification';
  const PROFILE='miami-trailer';
  const ALLOWED=Object.freeze(['historical-analysis','capacity-package-removal']);
  const SESSION=/^TCMC-[0-9]{8}T[0-9]{6}Z-[a-f0-9]{12}$/;
  const EXACT=Object.freeze(['active','createdAt','expiresAt','fixtureType','profileId','releaseVersion','scenarioIds','schemaVersion','sessionId']);
  const clone=v=>v==null?v:JSON.parse(JSON.stringify(v));
  let active=null,scenario=null,diagnostics=[],statusButton=null;
  const log=(code,detail={})=>diagnostics.push({code,at:new Date().toISOString(),...detail});
  function validateCertificationSession(value,now=new Date()){
    const errors=[];
    if(!value||typeof value!=='object'||Array.isArray(value))return{valid:false,errors:['fixture_not_object']};
    if(JSON.stringify(Object.keys(value).sort())!==JSON.stringify([...EXACT].sort()))errors.push('fixture_keys');
    if(value.schemaVersion!==1)errors.push('schema_version');
    if(value.fixtureType!==TYPE)errors.push('fixture_type');
    if(!SESSION.test(value.sessionId||''))errors.push('session_id');
    if(value.profileId!==PROFILE)errors.push('profile_id');
    if(value.releaseVersion!==root.appProfile?.releaseVersion)errors.push('release_version');
    if(value.active!==true)errors.push('inactive');
    if(!Array.isArray(value.scenarioIds)||!value.scenarioIds.length||value.scenarioIds.some(x=>!ALLOWED.includes(x))||new Set(value.scenarioIds).size!==value.scenarioIds.length)errors.push('scenario_ids');
    const created=Date.parse(value.createdAt),expires=Date.parse(value.expiresAt);
    if(!Number.isFinite(created)||!Number.isFinite(expires)||expires<=created||expires-created>8*60*60*1000||now.getTime()>=expires||created>now.getTime()+60000)errors.push('expiration');
    return{valid:errors.length===0,errors};
  }
  function buildUi(){
    let banner=document.getElementById('qaManualCertificationBanner');
    if(!banner){banner=document.createElement('aside');banner.id='qaManualCertificationBanner';banner.style.cssText='position:sticky;top:0;z-index:9000;background:#5b2100;color:#fff;padding:9px 14px;text-align:center;font:600 13px Segoe UI,sans-serif;pointer-events:none';document.body.prepend(banner)}
    banner.hidden=false;banner.innerHTML='';
    const label=document.createElement('span');label.textContent=`QA Manual Certification Active · ${active.sessionId.slice(0,18)}… · expires ${active.expiresAt} · ${active.profileId} · ${active.releaseVersion} `;
    const button=document.createElement('button');button.id='qaManualCertificationStatusButton';button.type='button';button.textContent='View QA Status';button.style.pointerEvents='auto';button.addEventListener('click',()=>{statusButton=button;panel().showModal()});
    banner.append(label,button);
    const syncOffset=()=>document.documentElement.style.setProperty('--qa-runtime-banner-height',`${banner.getBoundingClientRect().height}px`);
    syncOffset();root.ResizeObserver&&new root.ResizeObserver(syncOffset).observe(banner);
  }
  function panel(){
    let dialog=document.getElementById('qaManualCertificationDialog');if(dialog)return dialog;
    dialog=document.createElement('dialog');dialog.id='qaManualCertificationDialog';dialog.addEventListener('close',()=>statusButton?.focus());
    const heading=document.createElement('h2');heading.textContent='QA Manual Certification Status';
    const status=document.createElement('p');status.id='qaManualCertificationStatus';status.textContent='Certification Status: session authorized';
    const make=(id,text,fn)=>{const b=document.createElement('button');b.id=id;b.type='button';b.textContent=text;b.addEventListener('click',fn);return b};
    dialog.append(heading,status,
      make('qaPrepareHistorical','Prepare Historical Scenario',()=>activateHistoricalScenario()),
      make('qaPrepareRemoval','Prepare Removal Scenario',()=>activateRemovalScenario()),
      make('qaResetScenario','Reset Current QA Scenario',()=>{scenario=null;status.textContent='Certification Status: session authorized; scenario reset'}),
      make('qaCloseStatus','Close',()=>dialog.close()));
    document.body.append(dialog);return dialog;
  }
  async function initializeManualCertificationRuntime(){
    active=null;scenario=null;
    if(root.appProfile?.buildChannel!=='qa'){log('ignored_non_qa_channel',{channel:root.appProfile?.buildChannel||'development'});return null}
    if(root.appProfile?.profileId!==PROFILE){log('ignored_wrong_profile');return null}
    const provider=root.activePersistenceProvider?.getProvider?.();
    if(provider?.type!=='sqlite'||!provider.metadata?.getMetadata){log('sqlite_metadata_unavailable');return null}
    const marker=await provider.metadata.getMetadata(KEY),validated=validateCertificationSession(marker);
    if(!validated.valid){log('fixture_rejected',{errors:validated.errors});return null}
    active=Object.freeze(clone(marker));buildUi();log('fixture_consumed',{sessionId:active.sessionId});return clone(active);
  }
  function requireScenario(id){if(!active)throw new Error('qa_certification_session_required');if(!active.scenarioIds.includes(id))throw new Error('qa_scenario_not_authorized');return root.qaManualCertificationFixtures}
  function activateHistoricalScenario(){const f=requireScenario('historical-analysis').historical;scenario={scenarioId:f.scenarioId,sessionId:active.sessionId,quoteId:`${f.quoteIdPrefix}${active.sessionId}`,qaCertification:true,qaSessionId:active.sessionId,historicalVersion:f.historicalVersion,currentVersion:f.currentVersion,pricingDeltaCents:f.pricingDeltaCents,allowedDecisions:['cancel','keep-historical','recalculate']};document.getElementById('qaManualCertificationStatus').textContent='Certification Status: Historical Scenario prepared';return clone(scenario)}
  function activateRemovalScenario(){const f=requireScenario('capacity-package-removal').removal;scenario={scenarioId:f.scenarioId,sessionId:active.sessionId,quoteId:`${f.quoteIdPrefix}${active.sessionId}`,qaCertification:true,qaSessionId:active.sessionId,package:clone(f.package),triggerEquipmentId:f.triggerEquipmentId,allowedDecisions:['cancel','keep-package','review-later','remove-package']};document.getElementById('qaManualCertificationStatus').textContent='Certification Status: Removal Scenario prepared';return clone(scenario)}
  function disableCertificationRuntime(){active=null;scenario=null;statusButton=null;document.getElementById('qaManualCertificationBanner')?.remove();document.getElementById('qaManualCertificationDialog')?.remove();document.documentElement.style.removeProperty('--qa-runtime-banner-height');log('runtime_disabled');return true}
  const api=Object.freeze({initializeManualCertificationRuntime,getActiveCertificationSession:()=>clone(active),validateCertificationSession,listAllowedScenarios:()=>active?clone(active.scenarioIds):[],activateHistoricalScenario,activateRemovalScenario,getCertificationDiagnostics:()=>clone({buildChannel:root.appProfile?.buildChannel||'development',runtimeSupportAvailable:true,session:active,activeScenario:scenario,diagnostics}),disableCertificationRuntime});
  root.manualCertificationRuntimeService=api;
  if(typeof module!=='undefined'&&module.exports)module.exports={createForTest:(overrides={})=>{Object.assign(root,overrides);return api},...api};
})(typeof window!=='undefined'?window:globalThis);
