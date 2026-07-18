const assert = require('assert');
const { spawn, spawnSync } = require('child_process');
const http = require('http');
const path = require('path');

const root = path.resolve(__dirname, '..');
const dev = process.argv.includes('--dev');
const modeArg = process.argv.find(arg => arg.startsWith('--qa-mode='));
const qaMode = modeArg ? modeArg.split('=')[1] : 'active_provider';
const allowedModes = new Set(['import_only', 'active_provider', 'fallback']);
if (!allowedModes.has(qaMode)) throw new Error(`Unsupported QA mode: ${qaMode}`);
const port = dev ? 9361 : 9362;
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

function getJson(url) {
  return new Promise((resolve, reject) => {
    const request = http.get(url, response => {
      let body = '';
      response.on('data', chunk => { body += chunk; });
      response.on('end', () => { try { resolve(JSON.parse(body)); } catch (error) { reject(error); } });
    });
    request.on('error', reject);
    request.setTimeout(2000, () => request.destroy());
  });
}
async function page() {
  for (let attempt = 0; attempt < 120; attempt += 1) {
    try {
      const target = (await getJson(`http://127.0.0.1:${port}/json/list`)).find(item => item.type === 'page' && item.webSocketDebuggerUrl);
      if (target) return target;
    } catch (_) {}
    await delay(500);
  }
  throw new Error('No CDP target');
}
function cdp(url) {
  const socket = new WebSocket(url), pending = new Map(), events = [];
  let id = 0;
  const ready = new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  socket.onmessage = event => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const operation = pending.get(message.id); pending.delete(message.id);
      message.error ? operation.reject(new Error(message.error.message)) : operation.resolve(message.result || {});
    } else events.push(message);
  };
  return { events, close: () => socket.close(), async send(method, params = {}) {
    await ready; const current = ++id; socket.send(JSON.stringify({ id: current, method, params }));
    return new Promise((resolve, reject) => { pending.set(current, { resolve, reject }); setTimeout(() => pending.delete(current) && reject(new Error('CDP timeout')), 30000); });
  } };
}
async function evaluate(client, expression) {
  const response = await client.send('Runtime.evaluate', { expression: `(async()=>{try{return await (${expression})}catch(error){return{__error:String(error),stack:error.stack}}})()`, awaitPromise: true, returnByValue: true });
  const value = response.result.value;
  if (value?.__error) throw new Error(`${value.__error}\n${value.stack || ''}`);
  return value;
}
function start() {
  const env = { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${port}` };
  return dev ? spawn('cmd.exe', ['/c','npm.cmd','run','app:dev'], { cwd: root, env, windowsHide: true }) : spawn(path.join(root,'src-tauri/target/release/miami-trailer-quote.exe'), [], { cwd: root, env, windowsHide: true });
}

async function main() {
  const child = start(); let client;
  try {
    client = cdp((await page()).webSocketDebuggerUrl);
    await client.send('Runtime.enable'); await client.send('Network.enable'); await delay(2000);
    const result = await evaluate(client, `(async()=>{
      await appPersistenceReady;
      const K=sqliteLocalStorageImporter.KEYS,n=Date.now(),cid='cust-import-qa-'+n,qid='quote-import-qa-'+n;
      const source={version:1,customers:[{id:cid,firstName:'QA'}],quotes:[{id:qid,quoteNumber:'MIA-2098-0007',status:'Draft',customer:{id:cid},equipment:[{id:'item-'+n,description:'item',quantity:1,unitPrice:'10.00'}],fees:[{id:'fee-'+n,description:'fee',quantity:1,unitPrice:'1.00'}],discounts:[{id:'discount-'+n,type:'fixed',amount:'0.50'}],calculationBreakdown:{grossSubtotal:'10.00',feesSubtotal:'1.00',discountTotal:'0.50',taxTotal:'0.70',finalTotal:'11.20'},finalTotal:'11.20'}],counters:{2098:7}};
      localStorage.setItem(K.store,JSON.stringify(source));localStorage.setItem(K.theme,'"dark"');localStorage.setItem(K.palette,'{"preset":"qa"}');
      const before=[localStorage.getItem(K.store),localStorage.getItem(K.theme),localStorage.getItem(K.palette)];
      const p=createSqliteRepositoryProvider('sqlite:miami-trailer-quote-import-qa.sqlite3'),initialized=await p.initialize();
      await p.database.execute("DELETE FROM import_runs WHERE source_type='localStorage'");await p.database.execute("DELETE FROM quotes WHERE id LIKE 'quote-import-qa-%'");await p.database.execute("DELETE FROM customers WHERE id LIKE 'cust-import-qa-%'");await p.database.execute('DELETE FROM quote_counters WHERE year=$1',[2098]);
      const importer=sqliteLocalStorageImporter.createImporter({storage:localStorage,database:p.database}),plan=await importer.createImportPlan(importer.inspectLegacyStorage()),executed=await importer.executeImport(plan),verified=await importer.verifyImport(plan),repeated=await importer.createImportPlan(importer.inspectLegacyStorage());
      const counter=(await p.database.select('SELECT sequence FROM quote_counters WHERE year=$1',[2098]))[0]?.sequence;
      const settings=await p.settings.getAllSettings(),after=[localStorage.getItem(K.store),localStorage.getItem(K.theme),localStorage.getItem(K.palette)];
      let rollback=false;try{await p.database.transaction(async tx=>{await tx.execute('INSERT INTO app_metadata VALUES ($1,$2,$3)',['rollback-import-'+n,'true',new Date().toISOString()]);throw Error('ROLLBACK_QA')})}catch(error){rollback=/ROLLBACK_QA/.test(String(error))}
      const rollbackEmpty=(await p.database.select('SELECT key FROM app_metadata WHERE key=$1',['rollback-import-'+n])).length===0;
      await p.database.execute('DELETE FROM quotes WHERE id=$1',[qid]);await p.database.execute('DELETE FROM customers WHERE id=$1',[cid]);await p.database.execute('DELETE FROM quote_counters WHERE year=$1',[2098]);await p.database.execute('DELETE FROM import_runs WHERE id=$1',[plan.runId]);await p.close();
      const runtimeInstance=persistenceProvider,runtimeProvider=runtimeInstance.type,fallbackBefore=localStorage.getItem(K.store);
      const fallbackLocal=createPersistenceProvider(),fallbackSelector=createActivePersistenceProvider({localProvider:fallbackLocal,coordinator:{async prepareSqliteActivation(){return{recommendedProvider:'keep_localstorage',metadata:{reason:'sqlite_unavailable'}}},getProviderRecommendation(){return'keep_localstorage'}}});
      const fallbackProvider=await fallbackSelector.initialize();
      const fallbackState=fallbackSelector.getState();
      const fallbackUnchanged=fallbackBefore===localStorage.getItem(K.store);persistenceProvider=runtimeInstance;
      localStorage.removeItem(K.store);localStorage.removeItem(K.theme);localStorage.removeItem(K.palette);
      return{runtimeProvider,initialized,plan:plan.status,executed:executed.status,verified,repeated:repeated.status,fingerprint:plan.sourceFingerprint||plan.fingerprint||null,counter,settings,intact:JSON.stringify(before)===JSON.stringify(after),rollback,rollbackEmpty,fallbackType:fallbackProvider.type,fallbackState,fallbackUnchanged};
    })()`);
    assert.deepStrictEqual(result.initialized.migrations.versions,[1,2,3]);
    assert.strictEqual(result.plan,'ready'); assert.strictEqual(result.verified.ok,true); assert.strictEqual(result.repeated,'already_imported');
    assert.strictEqual(result.intact,true); assert.strictEqual(result.rollback,true); assert.strictEqual(result.rollbackEmpty,true);
    assert.ok(result.counter >= 7); assert.ok(result.settings.theme !== undefined); assert.strictEqual(result.fallbackType,'localStorage');
    assert.strictEqual(result.fallbackState.reason,'sqlite_unavailable');
    assert.strictEqual(result.fallbackUnchanged,true);
    if (qaMode === 'active_provider') assert.strictEqual(result.runtimeProvider,'sqlite');
    if (qaMode === 'fallback') assert.strictEqual(result.fallbackType,'localStorage');
    const failed = client.events.filter(event => event.method === 'Network.loadingFailed' && !event.params.canceled && event.params.type !== 'Other');
    const errors = client.events.filter(event => event.method === 'Runtime.consoleAPICalled' && ['error','assert'].includes(event.params.type));
    assert.deepStrictEqual(failed,[]); assert.deepStrictEqual(errors,[]);
    console.log(JSON.stringify({ mode:dev?'dev':'release',qaMode,result,failedResources:failed,consoleErrors:errors },null,2));
  } finally {
    client?.close(); if (child.pid) spawnSync('taskkill.exe',['/PID',String(child.pid),'/T','/F'],{stdio:'ignore'});
  }
}
main().catch(error => { console.error(error.stack || error); process.exit(1); });
