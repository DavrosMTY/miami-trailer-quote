'use strict';
const assert=require('assert'),fs=require('fs'),http=require('http'),path=require('path');
const {spawn,spawnSync}=require('child_process');
const installed=require('./technical-capacity-installed');
const config=require('./technical-capacity-certification-config');
const ROOT=path.resolve(__dirname,'..'),PORT=9348;
const RELEASE=path.join(ROOT,'dist','releases','miami-trailer',config.releaseVersion,'qa');
const SESSION=path.join(RELEASE,'manual-certification','certification-session.json');
const wait=ms=>new Promise(r=>setTimeout(r,ms));
function json(url){return new Promise((resolve,reject)=>{const q=http.get(url,r=>{let b='';r.on('data',x=>b+=x);r.on('end',()=>{try{resolve(JSON.parse(b))}catch(e){reject(e)}})});q.on('error',reject);q.setTimeout(2000,()=>q.destroy())})}
async function target(){for(let i=0;i<120;i++){try{const rows=await json(`http://127.0.0.1:${PORT}/json/list`),t=rows.find(x=>x.type==='page'&&x.webSocketDebuggerUrl);if(t)return t}catch(_){}await wait(500)}throw new Error('Installed WebView CDP target unavailable')}
function connect(url){const ws=new WebSocket(url),pending=new Map(),events=[];let id=0;ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id&&pending.has(m.id)){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(new Error(m.error.message)):p.resolve(m.result||{})}else if(m.method)events.push(m)};const ready=new Promise((r,j)=>{ws.onopen=r;ws.onerror=j});return{events,send:async(method,params={})=>{await ready;const n=++id;ws.send(JSON.stringify({id:n,method,params}));return new Promise((resolve,reject)=>{pending.set(n,{resolve,reject});setTimeout(()=>{if(pending.delete(n))reject(new Error(`CDP timeout ${method}`))},10000)})},close:()=>ws.close()}}
async function evalJs(cdp,expression){const r=await cdp.send('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true});if(r.exceptionDetails)throw new Error(r.exceptionDetails.exception?.description||r.exceptionDetails.text);return r.result?.value}
async function realClick(cdp,selector){const p=await evalJs(cdp,`(()=>{const e=document.querySelector(${JSON.stringify(selector)});if(!e)return null;e.scrollIntoView({block:'center'});const r=e.getBoundingClientRect(),top=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);if(top!==e&&!e.contains(top))return{x:r.left+r.width/2,y:r.top+r.height/2,blocked:true,top:top?.outerHTML?.slice(0,240)};e.click();return{x:r.left+r.width/2,y:r.top+r.height/2,blocked:false,disabled:e.disabled,ariaDisabled:e.getAttribute('aria-disabled'),pointerEvents:getComputedStyle(e).pointerEvents,top:top?.outerHTML?.slice(0,240)}})()`);assert(p,`missing ${selector}`);assert.equal(p.blocked,false,`${selector} is covered: ${p.top}`);await wait(700);return p}
async function runApp(exe,withSession){
  const child=spawn(exe,[],{cwd:ROOT,windowsHide:true,env:{...process.env,WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:`--remote-debugging-port=${PORT}`},stdio:'ignore'});
  let cdp;
  try{
    cdp=connect((await target()).webSocketDebuggerUrl);await cdp.send('Runtime.enable');await cdp.send('Network.enable');await cdp.send('Log.enable');
    await evalJs(cdp,`new Promise(r=>{const f=()=>window.__APP_BOOT_STATUS__?.ready?r(window.__APP_BOOT_STATUS__):setTimeout(f,100);f()})`);
    await evalJs(cdp,`(()=>{window.__qaUnhandled=[];window.__qaCsp=[];addEventListener('unhandledrejection',e=>window.__qaUnhandled.push(String(e.reason)));addEventListener('securitypolicyviolation',e=>window.__qaCsp.push(e.violatedDirective));return true})()`);
    const point=await realClick(cdp,'.topbar-primary-action');
    const opened=await evalJs(cdp,`document.getElementById('guidedQuoteBuilder')?.classList.contains('is-open')`);
    if(!withSession){const diagnostics=await evalJs(cdp,`({navigateType:typeof window.navigateApp,guided:Boolean(window.guidedQuoteBuilder),onclickType:typeof document.querySelector('.topbar-primary-action')?.onclick,boot:window.__APP_BOOT_STATUS__,bodyClass:document.body.className})`);return{point,opened,diagnostics}}
    const session=JSON.parse(fs.readFileSync(SESSION,'utf8'));
    const banner=await evalJs(cdp,`document.getElementById('qaManualCertificationBanner')?.textContent||''`);
    assert.match(banner,/QA Manual Certification Active/);
    await realClick(cdp,'#guidedStartScratch');
    const workflow=await evalJs(cdp,`(async()=>{const fire=(e,t='input')=>e.dispatchEvent(new Event(t,{bubbles:true}));const name=document.getElementById('guidedCustomerName');name.value='Customer QA ${session.sessionId}';fire(name);await new Promise(r=>setTimeout(r,350));document.getElementById('guidedContinue').click();await new Promise(r=>setTimeout(r,250));const trailer=document.querySelector('[data-trailer-id]');trailer?.click();await new Promise(r=>setTimeout(r,250));document.getElementById('guidedContinue').click();await new Promise(r=>setTimeout(r,250));const equipment=document.querySelector('[data-equipment-action="add"]');equipment?.click();await new Promise(r=>setTimeout(r,250));document.getElementById('guidedSaveDraft').click();await new Promise(r=>setTimeout(r,1200));const s=window.guidedQuoteBuilder.getState(),q=await window.quoteService.getById(s.quoteId);return{customerCreated:Boolean(s.customer.customerId),trailerSelected:Boolean(s.trailer.trailerId),equipmentSelected:s.equipment.items.length>0,draftSaved:s.saveStatus==='Saved',draftId:s.quoteId,quoteNumber:s.quoteNumber,qaCertification:q?.metadata?.qaCertification,qaSessionId:q?.metadata?.qaSessionId}})()`);
    await realClick(cdp,'#guidedExit');
    await realClick(cdp,'#qaManualCertificationStatusButton');await realClick(cdp,'#qaCloseStatus');
    const after=await evalJs(cdp,`(()=>{const b=document.querySelector('.topbar-primary-action'),r=b.getBoundingClientRect(),top=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return{overlayCount:document.querySelectorAll('dialog[open]').length,bodyLocked:document.body.classList.contains('dropdown-open')||document.body.classList.contains('sidebar-open')||getComputedStyle(document.body).overflow==='hidden',elementAtNewQuotePoint:top?.id||top?.className||top?.tagName,focusOwner:document.activeElement?.id||'',consoleErrors:window.__qaConsoleErrors||[],unhandledRejections:window.__qaUnhandled||[],cspViolations:window.__qaCsp||[]}})()`);
    const failedResources=cdp.events.filter(e=>e.method==='Network.loadingFailed').map(e=>e.params?.errorText||'failed');
    return{point,opened,session,banner,workflow,after,failedResources};
  }finally{cdp?.close();child.kill();await wait(700)}
}
function cli(args){const r=spawnSync(process.execPath,args,{cwd:ROOT,encoding:'utf8',windowsHide:true});if(r.status!==0)throw new Error((r.stderr||r.stdout).trim());return r.stdout}
async function main(){
  const installer=installed.findQaInstaller(ROOT,config.releaseVersion);
  const install=spawnSync(installer,['/S'],{windowsHide:true,encoding:'utf8'});assert.strictEqual(install.status,0,'qa.8 installer failed');
  const app=installed.resolveInstalledApplication({repoRoot:ROOT,expectedVersion:config.releaseVersion});
  const before=await runApp(app.executablePath,false);assert(before.opened,`New Quote failed before QA session: ${JSON.stringify(before)}`);
  cli(['scripts/technical-capacity-manual.js','prepare']);
  let active,cleanupPassed=false;
  try{active=await runApp(app.executablePath,true);assert(active.opened,'New Quote failed with QA session');assert(active.workflow.draftSaved);assert.match(active.workflow.quoteNumber,/^MIA-/);assert.equal(active.workflow.qaSessionId,active.session.sessionId)}
  finally{if(fs.existsSync(SESSION)){cli(['scripts/technical-capacity-manual.js','cleanup','--yes']);cleanupPassed=true}}
  const evidence={newQuoteEnabledBeforeSession:!before.point.disabled&&before.point.ariaDisabled!=='true'&&before.point.pointerEvents!=='none',newQuoteClickedBeforeSession:before.opened,newQuoteEnabledWithSession:!active.point.disabled&&active.point.ariaDisabled!=='true'&&active.point.pointerEvents!=='none',newQuoteClickedWithSession:active.opened,guidedBuilderOpened:active.opened,customerCreated:active.workflow.customerCreated,trailerSelected:active.workflow.trailerSelected,equipmentSelected:active.workflow.equipmentSelected,draftSaved:active.workflow.draftSaved,draftId:active.workflow.draftId,quoteNumber:active.workflow.quoteNumber,qaSessionLinked:active.workflow.qaCertification&&active.workflow.qaSessionId===active.session.sessionId,overlayCountAfterModalClose:active.after.overlayCount,bodyLockedAfterModalClose:active.after.bodyLocked,elementAtNewQuotePoint:active.after.elementAtNewQuotePoint,consoleErrors:active.after.consoleErrors,unhandledRejections:active.after.unhandledRejections,failedResources:active.failedResources,cspViolations:active.after.cspViolations,cleanupPassed};
  assert.equal(evidence.overlayCountAfterModalClose,0);assert.equal(evidence.bodyLockedAfterModalClose,false);assert.deepEqual(evidence.consoleErrors,[]);assert.deepEqual(evidence.unhandledRejections,[]);assert.deepEqual(evidence.failedResources,[]);assert.deepEqual(evidence.cspViolations,[]);console.log(JSON.stringify(evidence,null,2));
}
main().catch(e=>{console.error(`Installed QA New Quote smoke failed: ${e.stack||e.message}`);process.exitCode=1});
