'use strict';
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
async function waitForAppReadiness({listTargets,connect,evaluate,timeoutMs=60000,pollMs=250}){
  const deadline=Date.now()+timeoutMs;let last={targets:[],condition:null,error:null};
  while(Date.now()<deadline){try{const targets=await listTargets();last.targets=targets.map(t=>({id:t.id,type:t.type,url:t.url,title:t.title}));const target=targets.find(t=>t.type==='page'&&t.webSocketDebuggerUrl&&/^http:\/\/tauri\.localhost\/?/.test(t.url||''));if(target){const c=connect(target.webSocketDebuggerUrl);try{const condition=await evaluate(c,`({url:location.href,readyState:document.readyState,appReady:window.__APP_BOOT_STATUS__?.ready===true&&document.documentElement.dataset.appReady==='true',providerInitialized:window.persistenceProviderState?.ready===true&&window.persistenceProvider?.type==='sqlite',bootStatus:window.__APP_BOOT_STATUS__||null})`);last.condition=condition;if(condition.readyState==='complete'&&condition.appReady&&condition.providerInitialized)return{target,client:c,condition,elapsedMs:timeoutMs-(deadline-Date.now())};c.close?.()}catch(error){c.close?.();throw error}}}catch(error){last.error=String(error?.message||error)}await delay(pollMs)}
  throw new Error(`App readiness timeout after ${timeoutMs}ms: ${JSON.stringify(last)}`);
}
module.exports={waitForAppReadiness};
