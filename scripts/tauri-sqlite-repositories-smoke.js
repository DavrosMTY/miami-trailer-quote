const assert = require('assert');
const { spawn, spawnSync } = require('child_process');
const http = require('http');
const path = require('path');

const repoRoot = path.resolve(__dirname, '..');
const mode = process.argv.includes('--dev') ? 'dev' : 'release';
const port = Number(process.env.TAURI_SQLITE_REPOSITORY_CDP_PORT || (mode === 'dev' ? 9353 : 9354));
const exeIndex = process.argv.indexOf('--exe');
const releaseExe = exeIndex >= 0 ? path.resolve(process.argv[exeIndex + 1]) : path.join(repoRoot, 'src-tauri/target/release/miami-trailer-quote.exe');
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
function fetchJson(url) { return new Promise((resolve,reject) => { const req=http.get(url,res=>{let body='';res.on('data',c=>body+=c);res.on('end',()=>{try{resolve(JSON.parse(body));}catch(e){reject(e);}});});req.on('error',reject);req.setTimeout(2000,()=>req.destroy()); }); }
async function target() { const end=Date.now()+60000; while(Date.now()<end){try{const list=await fetchJson(`http://127.0.0.1:${port}/json/list`);const page=list.find(x=>x.type==='page'&&x.webSocketDebuggerUrl);if(page)return page;}catch(_){}await delay(500);}throw new Error('No WebView CDP target found'); }
function connect(url) {
  const ws=new WebSocket(url); let id=0; const pending=new Map(); const events=[];
  const ready=new Promise((resolve,reject)=>{ws.onopen=resolve;ws.onerror=reject;});
  ws.onmessage=event=>{const msg=JSON.parse(event.data);if(msg.id&&pending.has(msg.id)){const p=pending.get(msg.id);pending.delete(msg.id);msg.error?p.reject(new Error(msg.error.message)):p.resolve(msg.result||{});}else if(msg.method)events.push(msg);};
  async function send(method,params={}){await ready;const current=++id;ws.send(JSON.stringify({id:current,method,params}));return new Promise((resolve,reject)=>{pending.set(current,{resolve,reject});setTimeout(()=>{if(pending.delete(current))reject(new Error(`CDP timeout: ${method}`));},15000);});}
  return {send,events,close:()=>ws.close()};
}
async function evaluate(cdp,expression){const wrapped=`(async()=>{try{return await (${expression});}catch(error){return {__evaluationError:String(error),stack:error&&error.stack};}})()`;const response=await cdp.send('Runtime.evaluate',{expression:wrapped,awaitPromise:true,returnByValue:true});if(response.exceptionDetails)throw new Error(response.exceptionDetails.text);const value=response.result?.value;if(value?.__evaluationError)throw new Error(`${value.__evaluationError}\n${value.stack||''}`);return value;}
function start(){const env={...process.env,WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS:`--remote-debugging-port=${port}`};return mode==='dev'?spawn('cmd.exe',['/c','npm.cmd','run','app:dev'],{cwd:repoRoot,env,windowsHide:true}):spawn(releaseExe,[],{cwd:repoRoot,env,windowsHide:true});}

async function main(){
  const child=start();let cdp;
  try{
    const page=await target();cdp=connect(page.webSocketDebuggerUrl);await cdp.send('Runtime.enable');await cdp.send('Network.enable');await delay(2500);
    const result=await evaluate(cdp,`(async()=>{
      const qa='qa-'+Date.now();
      const provider=window.createSqliteRepositoryProvider('sqlite:miami-trailer-quote-repositories-qa.sqlite3');
      const initialized=await provider.initialize();
      await provider.database.execute("DELETE FROM quotes WHERE id LIKE 'quote-qa-%' OR id LIKE 'quote-copy-qa-%'");
      await provider.database.execute("DELETE FROM customers WHERE id LIKE 'cust-qa-%'");
      await provider.database.execute('DELETE FROM quote_counters WHERE year=$1',[2099]);
      const customer={id:'cust-'+qa,firstName:'QA',lastName:'Repository',businessName:'Technical QA',email:'qa@example.invalid',phone:'0000000000',createdAt:new Date().toISOString(),updatedAt:new Date().toISOString(),legacyPayload:{source:'qa'}};
      const createdCustomer=await provider.customers.createCustomer(customer);
      const readCustomer=await provider.customers.getCustomerById(customer.id);
      const updatedCustomer=await provider.customers.updateCustomer(customer.id,{city:'Miami'});
      const searchedCustomers=await provider.customers.searchCustomers({query:'Technical QA'});
      const quoteNumber=await provider.counters.getNextQuoteNumber(2099);
      const quote={id:'quote-'+qa,quoteNumber,customerId:customer.id,status:'Draft',schemaVersion:2,subtotal:'100.00',discountTotal:'5.00',taxTotal:'7.00',grandTotal:'102.00',notes:'technical qa',legacyPayload:{preserved:true},items:[{id:'item-'+qa,name:'QA Item',quantity:1,unitPrice:'100.00',subtotal:'100.00'}],fees:[{id:'fee-'+qa,name:'QA Fee',amount:'7.00'}],discounts:[{id:'discount-'+qa,name:'QA Discount',percentage:'5.00'}]};
      const createdQuote=await provider.quotes.createQuote(quote);
      const readQuote=await provider.quotes.getQuoteById(quote.id);
      const children=await Promise.all(['quote_items','quote_fees','quote_discounts'].map(table=>provider.database.select('SELECT COUNT(*) AS count FROM '+table+' WHERE quote_id=$1',[quote.id])));
      const updatedQuote=await provider.quotes.updateQuote(quote.id,{notes:'updated technical qa'});
      const duplicate=await provider.quotes.duplicateQuote(quote.id,{id:'quote-copy-'+qa});
      const filtered=await provider.quotes.filterQuotes({customerId:customer.id,status:'Draft'});
      let rollbackCaught=false;try{await provider.database.transaction(async tx=>{await tx.execute('INSERT INTO app_metadata (key,value_json,updated_at) VALUES ($1,$2,$3)',['rollback-'+qa,'true',new Date().toISOString()]);throw new Error('QA_ROLLBACK');});}catch(error){rollbackCaught=/QA_ROLLBACK/.test(String(error));}
      const rollbackRows=await provider.database.select('SELECT key FROM app_metadata WHERE key=$1',['rollback-'+qa]);
      await provider.quotes.deleteQuote(quote.id);await provider.quotes.deleteQuote('quote-copy-'+qa);
      const cascadeRows=await provider.database.select('SELECT id FROM quote_items WHERE quote_id=$1',[quote.id]);
      await provider.customers.deleteCustomer(customer.id);
      await provider.database.execute('DELETE FROM customers WHERE id=$1',[customer.id]);
      await provider.database.execute('DELETE FROM quote_counters WHERE year=$1',[2099]);
      const close=await provider.close();
      return {initialized,activeProvider:window.persistenceProvider?.type,createdCustomer:createdCustomer.ok,readCustomer:readCustomer?.id===customer.id,updatedCustomer:updatedCustomer.customer?.city==='Miami',searchedCustomers:searchedCustomers.length,quoteNumber,createdQuote:createdQuote.ok,snapshotPreserved:readQuote?.legacyPayload?.preserved===true,children:children.map(rows=>rows[0].count),updatedQuote:updatedQuote.quote?.notes==='updated technical qa',duplicate:duplicate.ok,filtered:filtered.length,rollbackCaught,rollbackEmpty:rollbackRows.length===0,cascadeEmpty:cascadeRows.length===0,close};
    })()`);
    assert.deepStrictEqual(result.initialized.migrations.versions,[1,2,3]);assert.strictEqual(result.activeProvider,'localStorage');
    for(const key of ['createdCustomer','readCustomer','updatedCustomer','createdQuote','snapshotPreserved','updatedQuote','duplicate','rollbackCaught','rollbackEmpty','cascadeEmpty'])assert.strictEqual(result[key],true,`${key} failed: ${JSON.stringify(result)}`);
    assert.strictEqual(result.searchedCustomers,1);assert.strictEqual(result.quoteNumber,'MIA-2099-0001');assert.deepStrictEqual(result.children,[1,1,1]);assert.ok(result.filtered>=2);assert.strictEqual(result.close.closed,true);
    const failures=cdp.events.filter(e=>e.method==='Network.loadingFailed'&&!e.params.canceled&&e.params.type!=='Other');
    const errors=cdp.events.filter(e=>e.method==='Runtime.consoleAPICalled'&&['error','assert'].includes(e.params.type));
    assert.deepStrictEqual(failures,[]);assert.deepStrictEqual(errors,[]);
    console.log(JSON.stringify({mode,result,failedResources:[],consoleErrors:[]},null,2));
  }finally{cdp?.close();if(child.pid)spawnSync('taskkill.exe',['/PID',String(child.pid),'/T','/F'],{stdio:'ignore'});}
}
main().catch(error=>{console.error(error.stack||error.message);process.exit(1);});
