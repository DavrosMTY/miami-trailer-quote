(function(root){
  'use strict';
  const KEY='qa_technical_capacity_manual_fixture';
  const TYPE='technical-capacity-manual-certification';
  const PROFILE='miami-trailer';
  const ALLOWED=Object.freeze(['historical-analysis','capacity-package-removal']);
  const SESSION=/^TCMC-[0-9]{8}T[0-9]{6}Z-[a-f0-9]{12}$/;
  const REQUIRED=Object.freeze(['active','createdAt','expiresAt','fixtureType','profileId','releaseVersion','scenarioIds','schemaVersion','sessionId']);
  const MARKER_KEYS=Object.freeze([...REQUIRED,'activeScenario','activeQuoteId','scenarioPreparedAt','scenarioVersion']);
  const clone=v=>v==null?v:JSON.parse(JSON.stringify(v));
  let active=null,scenario=null,diagnostics=[],statusButton=null;
  const log=(code,detail={})=>diagnostics.push({code,at:new Date().toISOString(),...detail});
  function validateCertificationSession(value,now=new Date()){
    const errors=[];
    if(!value||typeof value!=='object'||Array.isArray(value))return{valid:false,errors:['fixture_not_object']};
    if(REQUIRED.some(key=>!Object.prototype.hasOwnProperty.call(value,key))||Object.keys(value).some(key=>!MARKER_KEYS.includes(key)))errors.push('fixture_keys');
    if(value.activeScenario!=null&&!ALLOWED.includes(value.activeScenario))errors.push('active_scenario');
    if(value.activeQuoteId!=null&&typeof value.activeQuoteId!=='string')errors.push('active_quote_id');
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
    const button=document.createElement('button');button.id='qaManualCertificationStatusButton';button.type='button';button.textContent='View QA Status';button.style.pointerEvents='auto';button.addEventListener('click',async()=>{statusButton=button;await refreshStatus();panel().showModal()});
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
      make('qaPrepareHistorical','Prepare Historical Scenario',()=>activateHistoricalScenario().catch(showError)),
      make('qaPrepareRemoval','Prepare Removal Scenario',()=>activateRemovalScenario().catch(showError)),
      make('qaResetScenario','Reset Current QA Scenario',()=>resetScenario().catch(showError)),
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
    active=Object.freeze(clone(marker));scenario=marker.activeScenario?{scenarioId:marker.activeScenario,quoteId:marker.activeQuoteId,preparedAt:marker.scenarioPreparedAt,scenarioVersion:marker.scenarioVersion}:null;buildUi();log('fixture_consumed',{sessionId:active.sessionId});return clone(active);
  }
  function requireScenario(id){if(!active)throw new Error('qa_certification_session_required');if(!active.scenarioIds.includes(id))throw new Error('qa_scenario_not_authorized');return root.qaManualCertificationFixtures}
  function provider(){const value=root.activePersistenceProvider?.getProvider?.();if(value?.type!=='sqlite'||!value.metadata?.getMetadata||!value.metadata?.setMetadata)throw new Error('SQLite metadata is unavailable.');return value}
  function currentQuoteId(){const id=root.guidedQuoteBuilder?.getState?.()?.quoteId;if(!id)throw new Error('Save the current QA Draft before preparing a scenario.');return id}
  function showError(error){log('scenario_persistence_failed',{message:String(error?.message||error)});const status=document.getElementById('qaManualCertificationStatus');if(status)status.textContent=`Certification Status: ${error?.message||'Scenario persistence failed.'}`}
  function syntheticState(id,quote){
    const guided=clone(quote.metadata.guidedState),f=requireScenario(id);
    guided.qaScenario={scenarioId:id,sessionId:active.sessionId,scenarioVersion:1,preparedAt:new Date().toISOString()};
    if(id==='historical-analysis'){
      guided.technicalCapacity={...guided.technicalCapacity,capacityRulesVersion:f.historical.historicalVersion,historicalAnalysis:{analysisVersion:f.historical.historicalVersion,capacityRulesVersion:f.historical.historicalVersion,catalogVersion:'qa-historical-1',electrical:{sourceVersions:['qa-historical-1']}},historicalDecision:null,historicalDecisionVersion:null};
    }else guided.technicalCapacity={...guided.technicalCapacity,selectedPackages:[{...clone(f.removal.package),domain:'electrical'}]};
    return guided;
  }
  async function persistScenario(id){
    if(root.appProfile?.buildChannel!=='qa')throw new Error('QA build channel required.');
    if(!ALLOWED.includes(id))throw new Error('Invalid QA scenario.');
    const p=provider(),validated=validateCertificationSession(active);if(!validated.valid)throw new Error(`Invalid QA session: ${validated.errors.join(', ')}`);
    const quoteId=currentQuoteId(),quote=await root.quoteService.getById(quoteId);
    if(!quote||quote.metadata?.qaCertification!==true||quote.metadata?.qaSessionId!==active.sessionId)throw new Error('Current Draft is not linked to this QA session.');
    const previousMarker=await p.metadata.getMetadata(KEY),previousQuote=clone(quote),preparedAt=new Date().toISOString();
    const guided=syntheticState(id,quote);guided.qaScenario.preparedAt=preparedAt;
    const nextQuote={...quote,metadata:{...quote.metadata,guidedState:guided}};
    const nextMarker={...previousMarker,activeScenario:id,activeQuoteId:quoteId,scenarioPreparedAt:preparedAt,scenarioVersion:1};
    try{
      const saved=await root.quoteService.save(nextQuote,{mode:'Draft'});if(!saved?.ok)throw new Error(saved?.error||'Quote scenario write failed.');
      await p.metadata.setMetadata(KEY,nextMarker);
      const markerRead=await p.metadata.getMetadata(KEY),quoteRead=await root.quoteService.getById(quoteId);
      if(markerRead?.activeScenario!==id||markerRead?.activeQuoteId!==quoteId||quoteRead?.metadata?.guidedState?.qaScenario?.scenarioId!==id)throw new Error('Scenario read-back verification failed.');
      active=Object.freeze(clone(markerRead));scenario={scenarioId:id,quoteId,preparedAt,scenarioVersion:1};
      await refreshStatus();document.getElementById('qaManualCertificationStatus').textContent=`Certification Status: ${id==='historical-analysis'?'Historical':'Removal'} Scenario prepared`;return clone(scenario);
    }catch(error){
      try{await root.quoteService.save(previousQuote,{mode:'Draft'});await p.metadata.setMetadata(KEY,previousMarker)}catch(rollbackError){log('scenario_rollback_failed',{message:String(rollbackError?.message||rollbackError)})}
      throw error;
    }
  }
  async function activateHistoricalScenario(){return persistScenario('historical-analysis')}
  async function activateRemovalScenario(){return persistScenario('capacity-package-removal')}
  async function resetScenario(){
    const p=provider(),marker=await p.metadata.getMetadata(KEY),quoteId=marker.activeQuoteId,previousQuote=quoteId?await root.quoteService.getById(quoteId):null;
    if(previousQuote){const guided=clone(previousQuote.metadata?.guidedState);if(guided){delete guided.qaScenario;await root.quoteService.save({...previousQuote,metadata:{...previousQuote.metadata,guidedState:guided}},{mode:'Draft'})}}
    const next={...marker,activeScenario:null,activeQuoteId:null,scenarioPreparedAt:null,scenarioVersion:null};await p.metadata.setMetadata(KEY,next);
    const read=await p.metadata.getMetadata(KEY);if(read.activeScenario!==null||read.activeQuoteId!==null)throw new Error('Reset read-back verification failed.');
    active=Object.freeze(clone(read));scenario=null;document.getElementById('qaManualCertificationStatus').textContent='Certification Status: Reset completed';return true;
  }
  async function refreshStatus(){if(!active)return null;const marker=await provider().metadata.getMetadata(KEY);active=Object.freeze(clone(marker));scenario=marker.activeScenario?{scenarioId:marker.activeScenario,quoteId:marker.activeQuoteId,preparedAt:marker.scenarioPreparedAt,scenarioVersion:marker.scenarioVersion}:null;const status=document.getElementById('qaManualCertificationStatus');if(status)status.textContent=scenario?`Active scenario: ${scenario.scenarioId}; Active quote: ${scenario.quoteId}; Prepared at: ${scenario.preparedAt}; Scenario version: ${scenario.scenarioVersion}; Persistence verified.`:'Certification Status: session authorized';return clone(scenario)}
  function disableCertificationRuntime(){active=null;scenario=null;statusButton=null;document.getElementById('qaManualCertificationBanner')?.remove();document.getElementById('qaManualCertificationDialog')?.remove();document.documentElement.style.removeProperty('--qa-runtime-banner-height');log('runtime_disabled');return true}
  const api=Object.freeze({initializeManualCertificationRuntime,getActiveCertificationSession:()=>clone(active),validateCertificationSession,listAllowedScenarios:()=>active?clone(active.scenarioIds):[],activateHistoricalScenario,activateRemovalScenario,resetScenario,refreshStatus,getCertificationDiagnostics:()=>clone({buildChannel:root.appProfile?.buildChannel||'development',runtimeSupportAvailable:true,session:active,activeScenario:scenario,diagnostics}),disableCertificationRuntime});
  root.manualCertificationRuntimeService=api;
  if(typeof module!=='undefined'&&module.exports)module.exports={createForTest:(overrides={})=>{Object.assign(root,overrides);return api},...api};
})(typeof window!=='undefined'?window:globalThis);
