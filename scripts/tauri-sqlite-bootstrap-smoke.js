const assert = require('assert');
const fs = require('fs');
const { spawn, spawnSync } = require('child_process');
const http = require('http');
const path = require('path');

const repoRoot = path.resolve(__dirname, '..');
const mode = process.argv.includes('--dev') ? 'dev' : 'release';
const port = Number(process.env.TAURI_SQLITE_CDP_PORT || (mode === 'dev' ? 9343 : 9344));
const exeArgIndex = process.argv.indexOf('--exe');
const releaseExe = exeArgIndex >= 0 && process.argv[exeArgIndex + 1]
  ? path.resolve(process.argv[exeArgIndex + 1])
  : path.join(repoRoot, 'src-tauri', 'target', 'release', 'miami-trailer-quote.exe');
const delay = ms => new Promise(resolve => setTimeout(resolve, ms));

function fetchJson(url) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, response => {
      let body = '';
      response.on('data', chunk => { body += chunk; });
      response.on('end', () => { try { resolve(JSON.parse(body)); } catch (error) { reject(error); } });
    });
    req.on('error', reject);
    req.setTimeout(2000, () => req.destroy(new Error(`Timed out fetching ${url}`)));
  });
}

async function waitForTarget() {
  const deadline = Date.now() + 60000;
  while (Date.now() < deadline) {
    try {
      const targets = await fetchJson(`http://127.0.0.1:${port}/json/list`);
      const page = targets.find(target => target.type === 'page' && target.webSocketDebuggerUrl);
      if (page) return page;
    } catch (_) {}
    await delay(500);
  }
  throw new Error(`No WebView CDP target found on port ${port}`);
}

function connectCdp(url) {
  const socket = new WebSocket(url);
  const pending = new Map();
  const events = [];
  let id = 0;
  const ready = new Promise((resolve, reject) => { socket.onopen = resolve; socket.onerror = reject; });
  socket.onmessage = event => {
    const message = JSON.parse(event.data);
    if (message.id && pending.has(message.id)) {
      const item = pending.get(message.id);
      pending.delete(message.id);
      message.error ? item.reject(new Error(message.error.message)) : item.resolve(message.result || {});
    } else if (message.method) events.push(message);
  };
  async function send(method, params = {}) {
    await ready;
    const messageId = ++id;
    socket.send(JSON.stringify({ id: messageId, method, params }));
    return new Promise((resolve, reject) => pending.set(messageId, { resolve, reject }));
  }
  return { send, events, close: () => socket.close() };
}

async function evaluate(cdp, expression) {
  const response = await cdp.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
  if (response.exceptionDetails) throw new Error(response.exceptionDetails.text || 'Runtime evaluation failed');
  return response.result?.value;
}

function startApp() {
  const env = { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: `--remote-debugging-port=${port}` };
  if (mode === 'dev') return spawn('cmd.exe', ['/c', 'npm.cmd', 'run', 'app:dev'], { cwd: repoRoot, env, windowsHide: true });
  return spawn(releaseExe, [], { cwd: repoRoot, env, windowsHide: true });
}

async function main() {
  const child = startApp();
  let cdp;
  try {
    const target = await waitForTarget();
    cdp = connectCdp(target.webSocketDebuggerUrl);
    await cdp.send('Runtime.enable');
    await cdp.send('Network.enable');
    await delay(2500);
    const result = await evaluate(cdp, `(async () => ({
      check: await window.sqliteBootstrap.runBootstrapCheck(),
      runtimeDetected: window.sqliteBootstrap.isTauriRuntime(),
      providerType: window.persistenceProvider?.type || null,
      appDataDir: await window.__TAURI__.path.appDataDir()
    }))()`);
    assert.strictEqual(result.runtimeDetected, true, 'Tauri runtime should be detected');
    assert.strictEqual(result.providerType, 'localStorage', 'LocalStorage provider should remain active');
    for (const field of ['opened', 'tableCreated', 'inserted', 'selected', 'deleted', 'deletionConfirmed', 'closed']) {
      assert.strictEqual(result.check[field], true, `${field} should pass: ${JSON.stringify(result.check)}`);
    }
    assert.strictEqual(result.check.ok, true, 'SQLite bootstrap check should pass');
    const databasePath = path.join(result.appDataDir, 'miami-trailer-quote.sqlite3');
    assert.ok(fs.existsSync(databasePath), 'SQLite file should exist in app data');
    assert.ok(!databasePath.toLowerCase().startsWith(repoRoot.toLowerCase()), 'SQLite file should not be created in repository');
    const failures = cdp.events.filter(event => event.method === 'Network.loadingFailed' && !event.params.canceled && event.params.type !== 'Other');
    const consoleErrors = cdp.events.filter(event => event.method === 'Runtime.consoleAPICalled' && ['error', 'assert'].includes(event.params.type));
    assert.deepStrictEqual(failures, [], 'no local resources should fail');
    assert.deepStrictEqual(consoleErrors, [], 'no console errors should occur');
    console.log(JSON.stringify({ mode, databasePath, check: result.check, failedResources: [], consoleErrors: [] }, null, 2));
  } finally {
    cdp?.close();
    if (child.pid) spawnSync('taskkill.exe', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' });
  }
}

main().catch(error => { console.error(error.stack || error.message); process.exit(1); });
