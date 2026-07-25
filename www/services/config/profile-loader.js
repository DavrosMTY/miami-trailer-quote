(function(root){
  'use strict';
  const clone=v=>v==null?v:JSON.parse(JSON.stringify(v));
  const freeze=v=>{if(v&&typeof v==='object'&&!Object.isFrozen(v)){Object.freeze(v);Object.values(v).forEach(freeze)}return v};
  let active=null, diagnostics=[];
  function validateProfile(p){const errors=[];if(!p||p.schemaVersion!==1)errors.push('unsupported schemaVersion');if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(p?.profileId||''))errors.push('invalid profileId');if(!/^[A-Z0-9]{2,8}$/.test(p?.quotePrefix||''))errors.push('invalid quotePrefix');if(!/^[A-Za-z0-9._-]+\.sqlite3$/.test(p?.databaseFilename||''))errors.push('invalid databaseFilename');if(errors.length)throw new Error(errors.join('; '));return p}
  function freezeRuntimeProfile(p){return freeze(clone(p))}
  function loadProfile(profileId){const bundled=root.__ACTIVE_PROFILE__;if(!bundled||bundled.profileId!==profileId)throw new Error(`Bundled profile not found: ${profileId}`);return clone(bundled)}
  function resolveProfile(profileId){try{if(!profileId)throw new Error('Bundled profile identity is missing');active=freezeRuntimeProfile(validateProfile(loadProfile(profileId)));diagnostics.push({ok:true,profileId,timestamp:new Date().toISOString()});return active}catch(error){diagnostics.push({ok:false,profileId,error:String(error.message||error),timestamp:new Date().toISOString()});throw error}}
  function getActiveProfile(){if(!active)throw new Error('Active profile is not initialized');return active}
  function getProfileDiagnostics(){return clone(diagnostics)}
  function isFeatureEnabled(name){return getActiveProfile().features?.[name]===true}
  const api=Object.freeze({loadProfile,validateProfile,resolveProfile,getActiveProfile,getProfileDiagnostics,isFeatureEnabled,freezeRuntimeProfile});
  root.profileLoader=api;
  active=resolveProfile(root.__ACTIVE_PROFILE__?.profileId);
  Object.defineProperty(root,'appProfile',{value:active,writable:false,configurable:false,enumerable:true});
  Object.defineProperty(root,'appConfig',{value:active,writable:false,configurable:false,enumerable:true});
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
