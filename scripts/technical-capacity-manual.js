'use strict';

const assert = require('assert');
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const readline = require('readline/promises');
const { execFileSync } = require('child_process');
const { DatabaseSync } = require('node:sqlite');
const installed = require('./technical-capacity-installed');
const certification = require('./technical-capacity-certification-config');

const ROOT = path.resolve(__dirname, '..');
const VERSION = certification.releaseVersion;
const BRANCH = 'fix/qa-runtime-multi-draft-save';
const RELEASE = path.join(ROOT, 'dist', 'releases', 'miami-trailer', VERSION, 'qa');
const CERT = path.join(RELEASE, 'manual-certification');
const SESSION = path.join(CERT, 'certification-session.json');
const RESULTS = path.join(CERT, 'manual-results.json');
const FIXTURE_KEY = certification.fixtureKey;
const RESULT_NAMES = Object.freeze([
  'historicalCancel', 'keepHistorical', 'keepHistoricalRestored', 'recalculatePreview',
  'recalculateCancel', 'recalculateApply', 'previousSnapshotPreserved', 'removeCancel',
  'keepPackage', 'keepPackageRestored', 'reviewLater', 'reviewLaterRestored',
  'removePackage', 'equipmentPreserved', 'pricingRecalculated',
  'technicalSystemsReevaluated', 'technicalCapacityReevaluated', 'readyReevaluated'
]);
const SCREENSHOTS = Object.freeze([
  '01-historical-modal.png', '02-historical-cancel-result.png', '03-keep-historical.png',
  '04-keep-restored.png', '05-recalculate-preview.png', '06-recalculate-result.png',
  '07-remove-modal.png', '08-remove-cancel-result.png', '09-keep-package-restored.png',
  '10-review-later-restored.png', '11-remove-package-result.png', '12-final-review.png'
]);
const DIRS = Object.freeze(['evidence', 'screenshots', 'database', 'logs', 'reports']);

function fail(message) { throw new Error(message); }
function readJson(file) { return JSON.parse(fs.readFileSync(file, 'utf8')); }
function writeJson(file, value) {
  assertInside(file, CERT);
  const temporary = `${file}.${process.pid}.tmp`;
  assertInside(temporary, CERT);
  fs.writeFileSync(temporary, `${JSON.stringify(value, null, 2)}\n`, { encoding: 'utf8', flag: 'wx' });
  fs.renameSync(temporary, file);
}
function sha256(file) {
  const hash = crypto.createHash('sha256');
  hash.update(fs.readFileSync(file));
  return hash.digest('hex');
}
function git(args) { return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', windowsHide: true }).trim(); }
function assertInside(candidate, parent) {
  const target = path.resolve(candidate);
  const base = `${path.resolve(parent)}${path.sep}`;
  if (target !== path.resolve(parent) && !target.startsWith(base)) fail(`Unsafe path outside certification directory: ${target}`);
  let cursor = target;
  while (cursor.startsWith(path.resolve(parent))) {
    if (fs.existsSync(cursor) && fs.lstatSync(cursor).isSymbolicLink()) fail(`Symlink/reparse target rejected: ${cursor}`);
    const next = path.dirname(cursor);
    if (next === cursor) break;
    cursor = next;
  }
  return target;
}
function validSessionId(value) { return /^TCMC-[0-9]{8}T[0-9]{6}Z-[a-f0-9]{12}$/.test(value); }
function newSessionId(now = new Date()) {
  return `TCMC-${now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')}-${crypto.randomBytes(6).toString('hex')}`;
}
function installedExe() {
  return path.join(process.env.LOCALAPPDATA || '', 'Miami Food Trailer Quote', 'miami-trailer-quote.exe');
}
function installerPath() {
  return path.join(RELEASE, 'artifacts', 'installer', `miami-trailer-quote-${VERSION}-setup.exe`);
}
function sqlitePath() {
  const candidate = path.join(process.env.APPDATA || '', 'com.miamitrailer.quote', 'miami-trailer-quote.sqlite3');
  if (!fs.existsSync(candidate)) fail(`Miami SQLite not found: ${candidate}`);
  return candidate;
}
function database(file, readOnly = false) { return new DatabaseSync(file, { readOnly }); }
function integrity(file) {
  const db = database(file, true);
  try { return String(db.prepare('PRAGMA integrity_check').get().integrity_check); } finally { db.close(); }
}
function consistentBackup(source, destination) {
  assertInside(destination, CERT);
  const db = database(source, true);
  try { db.exec(`VACUUM INTO '${destination.replace(/'/g, "''")}'`); } finally { db.close(); }
  if (integrity(destination) !== 'ok') fail('SQLite backup integrity_check did not return ok');
}
function manifest() {
  const value = readJson(path.join(RELEASE, 'release-manifest.json'));
  for (const [key, expected] of Object.entries({
    profileId: 'miami-trailer', productName: 'Miami Food Trailer Quote',
    appIdentifier: 'com.miamitrailer.quote', appVersion: VERSION, channel: 'qa'
  })) assert.strictEqual(value[key], expected, `release ${key} mismatch`);
  return value;
}
function preflight({ requireBranch = true } = {}) {
  assert.strictEqual(path.resolve(git(['rev-parse', '--show-toplevel'])), ROOT, 'repository mismatch');
  if (requireBranch) assert.strictEqual(git(['branch', '--show-current']), BRANCH, 'branch mismatch');
  manifest();
  const installer = installerPath();
  const executable = installedExe();
  assert.ok(fs.existsSync(installer), `installer missing: ${installer}`);
  assert.ok(fs.existsSync(executable), `installed executable missing: ${executable}`);
  const app = installed.resolveInstalledApplication({ repoRoot: ROOT, expectedVersion: VERSION });
  assert.strictEqual(path.resolve(app.executablePath), path.resolve(executable), 'wrong installed executable');
  assert.strictEqual(installed.forbiddenInstalledPath(executable, ROOT), false, 'release/dist executable rejected');
  return { installer, executable, app, release: manifest() };
}
function loadSession() {
  if (!fs.existsSync(SESSION)) fail(`No prepared session. Run npm.cmd run qa:capacity:manual:prepare`);
  const value = readJson(SESSION);
  if (!validSessionId(value.sessionId)) fail('Invalid or manipulated sessionId');
  assertInside(value.certificationDirectory, CERT);
  return value;
}
function fixtureMarker(db, sessionId) {
  const row = db.prepare('SELECT value_json FROM app_metadata WHERE key=?').get(FIXTURE_KEY);
  if (!row) return null;
  const value = JSON.parse(row.value_json);
  if (!validSessionId(value.sessionId) || value.sessionId !== sessionId) fail('Fixture belongs to another or manipulated session');
  return value;
}
function setFixture(db, sessionId) {
  const createdAt = new Date();
  const value = {
    schemaVersion: certification.schemaVersion, fixtureType: certification.fixtureType,
    sessionId, profileId: certification.profileId, releaseVersion: VERSION, active: true,
    createdAt: createdAt.toISOString(),
    expiresAt: new Date(createdAt.getTime() + certification.sessionDurationHours * 60 * 60 * 1000).toISOString(),
    scenarioIds: [...certification.allowedScenarioIds]
  };
  db.prepare('INSERT OR REPLACE INTO app_metadata(key,value_json,updated_at) VALUES(?,?,?)')
    .run(FIXTURE_KEY, JSON.stringify(value), new Date().toISOString());
  return value;
}
function processRows() {
  const script = `$p=Get-CimInstance Win32_Process -Filter "Name='miami-trailer-quote.exe'" -ErrorAction SilentlyContinue; @($p|ForEach-Object{$gp=Get-Process -Id $_.ProcessId -ErrorAction SilentlyContinue;[pscustomobject]@{pid=$_.ProcessId;parentPid=$_.ParentProcessId;executablePath=$_.ExecutablePath;processStartTime=if($gp){$gp.StartTime.ToUniversalTime().ToString('o')}else{$null}}})|ConvertTo-Json -Compress`;
  try {
    const raw = execFileSync('powershell.exe', ['-NoProfile', '-Command', script], { encoding: 'utf8', windowsHide: true }).trim();
    return raw ? [].concat(JSON.parse(raw)) : [];
  } catch (_) { return []; }
}
function selectInstalledProcess() {
  const expected = path.resolve(installedExe()).toLowerCase();
  const matches = processRows().filter(item => item.executablePath && path.resolve(item.executablePath).toLowerCase() === expected);
  if (matches.length !== 1) fail(`Expected exactly one installed application process; found ${matches.length}. Close duplicates and retry.`);
  return matches[0];
}
function quoteObservation(session) {
  const db = database(session.sqlitePath, true);
  try {
    const rows = db.prepare(`SELECT id,quote_number,status,grand_total_cents,full_snapshot_json
      FROM quotes WHERE deleted_at IS NULL AND full_snapshot_json LIKE ? ORDER BY updated_at DESC`).all(`%${session.sessionId}%`);
    if (rows.length !== 1) fail(`Expected exactly one QA Draft containing ${session.sessionId}; found ${rows.length}. Save only the current checklist Draft, then retry.`);
    const row = rows[0];
    const quote = JSON.parse(row.full_snapshot_json);
    if (!/^MIA-[0-9]{4}-[0-9]{4}$/.test(row.quote_number)) fail(`Unsafe or missing Miami quote number: ${row.quote_number}`);
    return {
      sessionId: session.sessionId, timestamp: new Date().toISOString(), draftId: row.id,
      quoteNumber: row.quote_number, quoteStatus: row.status, currentStep: quote.currentStep || null,
      pricingTotalCents: row.grand_total_cents, historicalDecision: quote.technicalCapacity?.historicalDecision || null,
      packageDecision: quote.technicalCapacity?.decisions?.at(-1)?.decision || null,
      selectedPackages: quote.technicalCapacity?.selectedPackages || [], equipment: quote.equipment || quote.items || []
    };
  } finally { db.close(); }
}
function sessionQuotes(session) {
  const db = database(session.sqlitePath, true);
  try {
    return db.prepare(`SELECT id,quote_number,customer_id,status,full_snapshot_json
      FROM quotes WHERE deleted_at IS NULL AND full_snapshot_json LIKE ? ORDER BY created_at`).all(`%${session.sessionId}%`).map(row => {
      const quote = JSON.parse(row.full_snapshot_json);
      return {
        quoteId:row.id, quoteNumber:row.quote_number, customerId:row.customer_id,
        saveStatus:quote.metadata?.guidedState?.saveStatus || 'Saved',
        activeScenario:quote.metadata?.guidedState?.qaScenario?.scenarioId || null,
        qaSessionId:quote.metadata?.qaSessionId || null
      };
    });
  } finally { db.close(); }
}
function scenarioObservation(session) {
  const db=database(session.sqlitePath,true);
  try {
    const marker=fixtureMarker(db,session.sessionId);
    const quoteId=marker?.activeQuoteId||null;
    const row=quoteId?db.prepare('SELECT quote_number,full_snapshot_json FROM quotes WHERE id=? AND deleted_at IS NULL').get(quoteId):null;
    const quote=row?JSON.parse(row.full_snapshot_json):null;
    const guided=quote?.metadata?.guidedState||null,quoteScenario=guided?.qaScenario?.scenarioId||null,errors=[];
    if(marker?.activeScenario&&!certification.allowedScenarioIds.includes(marker.activeScenario))errors.push('app_metadata.activeScenario is invalid');
    if(Boolean(marker?.activeScenario)!==Boolean(marker?.activeQuoteId))errors.push('activeScenario and activeQuoteId must both be set or null');
    if(marker?.activeQuoteId&&!quote)errors.push('activeQuoteId quote was not found');
    if(quote&&quote.metadata?.qaCertification!==true)errors.push('quote.qaCertification is not true');
    if(quote&&quote.metadata?.qaSessionId!==session.sessionId)errors.push('quote.qaSessionId does not match sessionId');
    if((marker?.activeScenario||null)!==quoteScenario)errors.push('quote technicalCapacity QA scenario does not match app_metadata.activeScenario');
    return {marker,quote,row,guided,activeScenario:marker?.activeScenario||null,activeQuoteId:marker?.activeQuoteId||null,scenarioPreparedAt:marker?.scenarioPreparedAt||null,scenarioVersion:marker?.scenarioVersion||null,quoteScenario,scenarioConsistent:errors.length===0,consistencyErrors:errors};
  } finally {db.close()}
}
function prepare() {
  const verified = preflight();
  if (fs.existsSync(SESSION)) {
    const prior = readJson(SESSION);
    if (prior.cleanupState !== 'completed') fail(`An unfinished session already exists: ${prior.sessionId}`);
  }
  for (const name of DIRS) fs.mkdirSync(path.join(CERT, name), { recursive: true });
  const sessionId = newSessionId();
  const sourceDb = sqlitePath();
  const backup = path.join(CERT, 'database', `sqlite-backup-${sessionId}.sqlite3`);
  consistentBackup(sourceDb, backup);
  const db = database(sourceDb);
  let fixture;
  try {
    db.exec('BEGIN IMMEDIATE');
    const existing = db.prepare('SELECT value_json FROM app_metadata WHERE key=?').get(FIXTURE_KEY);
    if (existing) fail('Another Technical Capacity manual fixture is already active');
    fixture = setFixture(db, sessionId);
    db.exec('COMMIT');
  } catch (error) { try { db.exec('ROLLBACK'); } catch (_) {} throw error; } finally { db.close(); }
  const value = {
    schemaVersion: 1, sessionId, operator: os.userInfo().username, preparedAt: new Date().toISOString(),
    version: VERSION, profileId: 'miami-trailer', appIdentifier: 'com.miamitrailer.quote',
    productName: 'Miami Food Trailer Quote', channel: 'qa', installedExecutable: verified.executable,
    installer: verified.installer, hashes: { installerSha256: sha256(verified.installer), installedExecutableSha256: sha256(verified.executable), initialSqliteSha256: sha256(sourceDb) },
    sqlitePath: sourceDb, sqliteBackup: backup, sqliteBackupIntegrity: integrity(backup),
    certificationDirectory: CERT, fixture, fixtureState: 'active', cleanupState: 'pending',
    draftId: null, quoteNumber: null, validationState: 'INCOMPLETE'
  };
  writeJson(SESSION, value);
  writeJson(RESULTS, Object.fromEntries(RESULT_NAMES.map(name => [name, null])));
  console.log(`Manual certification runtime prepared (this is not a certification PASS).\n\nSession ID: ${sessionId}\nExpires: ${fixture.expiresAt}\nInstalled executable: ${verified.executable}\nSQLite backup: ${backup}\n\nNEXT STEPS:\n1. Open the installed Miami Food Trailer Quote application.\n2. Confirm the QA Manual Certification Active banner.\n3. Select View QA Status.\n4. Select Prepare Historical Scenario.`);
}
function status() {
  const session = loadSession();
  const processes = processRows().filter(p => p.executablePath && path.resolve(p.executablePath).toLowerCase() === path.resolve(session.installedExecutable).toLowerCase());
  let observed = null; try { observed = quoteObservation(session); } catch (_) {}
  const scenario=scenarioObservation(session);
  const qaQuotes=sessionQuotes(session);
  const results = readJson(RESULTS);
  const pending = Object.entries(results).filter(([, value]) => value == null).map(([name]) => name);
  const missing = SCREENSHOTS.filter(name => !fs.existsSync(path.join(CERT, 'screenshots', name)));
  console.log(JSON.stringify({
    runtimeSupportAvailable: true, buildChannel: session.channel, sessionAuthorized: session.fixtureState === 'active',
    fixtureConsumed: processes.length > 0 && session.fixtureState === 'active', fixtureExpiresAt: session.fixture?.expiresAt || null,
    activeScenario: scenario.activeScenario, activeQuoteId: scenario.activeQuoteId,
    scenarioPreparedAt: scenario.scenarioPreparedAt, scenarioVersion: scenario.scenarioVersion,
    quoteScenario: scenario.quoteScenario, scenarioConsistent: scenario.scenarioConsistent,
    consistencyErrors: scenario.consistencyErrors, qaQuotes, qaQuoteIds:qaQuotes.map(row=>row.quoteId),
    runtimeBannerExpected: session.fixtureState === 'active', cleanupRequired: session.cleanupState !== 'completed',
    sessionId: session.sessionId, version: session.version, installedExecutable: session.installedExecutable,
    fixtureState: session.fixtureState, application: processes.length ? 'open' : 'closed',
    pid: processes.map(p => p.pid), evidenceDraftId:session.draftId||null,
    currentOpenDraftId:null, activeScenarioQuoteId:scenario.activeQuoteId,
    sessionQuoteIds:qaQuotes.map(row=>row.quoteId), draftId:session.draftId||null,
    quoteNumber:session.quoteNumber||null, pendingResults: pending,
    missingScreenshots: missing, nextStep: observed ? 'Continue the checklist and record the next result.' : `Create and save the Draft containing ${session.sessionId}.`
  }, null, 2));
}
function saveDiagnose(){
  const session=loadSession(),quotes=sessionQuotes(session),db=database(session.sqlitePath,true);
  try{
    const integrityResult=String(db.prepare('PRAGMA integrity_check').get().integrity_check);
    const foreignKeys=db.prepare('PRAGMA foreign_key_check').all();
    const current=quotes.at(-1)||null;
    const customer=current?.customerId?db.prepare('SELECT id FROM customers WHERE id=? AND deleted_at IS NULL').get(current.customerId):null;
    const duplicateItems=db.prepare('SELECT id,COUNT(*) count FROM quote_items GROUP BY id HAVING COUNT(*)>1').all();
    console.log(JSON.stringify({
      readOnly:true,sessionId:session.sessionId,currentQuoteDetected:current,
      quotePersisted:Boolean(current),customerPersisted:Boolean(customer),customerId:current?.customerId||null,
      quoteId:current?.quoteId||null,quoteNumber:current?.quoteNumber||null,
      qaSessionMatch:current?.qaSessionId===session.sessionId,
      validationErrors:[],repositoryResult:current?'persisted':'not-found',
      lastSaveError:null,correlationId:null,sqliteIntegrity:integrityResult,
      relatedConstraints:{foreignKeyViolations:foreignKeys,duplicateQuoteItemIds:duplicateItems}
    },null,2));
  }finally{db.close()}
}
function diagnoseScenario(){
  const session=loadSession(),value=scenarioObservation(session),now=Date.now(),expiresAt=value.marker?.expiresAt||null;
  console.log(JSON.stringify({
    sessionMarkerRaw:value.marker?{...value.marker,sessionId:`${String(value.marker.sessionId).slice(0,18)}...`}:null,
    activeScenario:value.activeScenario,activeQuoteId:value.activeQuoteId,quoteFound:Boolean(value.quote),
    quoteSessionMatch:value.quote?.metadata?.qaSessionId===session.sessionId,
    guidedScenarioState:value.guided?.qaScenario||null,scenarioConsistency:value.scenarioConsistent,
    consistencyErrors:value.consistencyErrors,expectedModal:value.activeScenario==='historical-analysis'?'Historical Analysis':value.activeScenario==='capacity-package-removal'?'Capacity package removal':null,
    modalTriggerConditions:{savedHistoricalAnalysis:Boolean(value.guided?.technicalCapacity?.historicalAnalysis),historicalRulesVersion:value.guided?.technicalCapacity?.historicalAnalysis?.capacityRulesVersion||null,currentRulesVersion:null},
    expiration:{expiresAt,expired:expiresAt?now>=Date.parse(expiresAt):null},buildChannel:session.channel
  },null,2));
}
function captureBefore() {
  const session = loadSession();
  const process = selectInstalledProcess();
  const quote = quoteObservation(session);
  const copy = path.join(CERT, 'database', 'sqlite-before.sqlite3');
  consistentBackup(session.sqlitePath, copy);
  const markerDb = database(session.sqlitePath, true); let fixture;
  try { fixture = fixtureMarker(markerDb, session.sessionId); } finally { markerDb.close(); }
  const processEvidence = { sessionId: session.sessionId, timestamp: new Date().toISOString(), initialPid: process.pid, executablePath: process.executablePath, processStartTime: process.processStartTime, parentPid: process.parentPid };
  writeJson(path.join(CERT, 'evidence', 'process-before.json'), processEvidence);
  writeJson(path.join(CERT, 'evidence', 'quote-before.json'), { ...quote, sqlitePath: session.sqlitePath, sqliteSha256: sha256(copy), fixtureState: fixture?.active ? 'active' : 'disabled' });
  writeJson(SESSION, { ...session, draftId: quote.draftId, quoteNumber: quote.quoteNumber });
  console.log(`Capture before complete.\nInitial PID: ${process.pid}\nDraft: ${quote.draftId}\nQuote number: ${quote.quoteNumber}`);
}
function descendantPids(pid) {
  const script = `Get-CimInstance Win32_Process|Where-Object{$_.ParentProcessId -eq ${Number(pid)}}|Select-Object -ExpandProperty ProcessId|ConvertTo-Json -Compress`;
  try { const raw = execFileSync('powershell.exe', ['-NoProfile', '-Command', script], { encoding: 'utf8', windowsHide: true }).trim(); return raw ? [].concat(JSON.parse(raw)) : []; } catch (_) { return []; }
}
function verifyClosed() {
  const session = loadSession();
  const before = readJson(path.join(CERT, 'evidence', 'process-before.json'));
  const alive = processRows().some(p => p.pid === before.initialPid);
  const children = descendantPids(before.initialPid);
  const webviews = processRows().filter(p => /webview/i.test(path.basename(p.executablePath || '')) && (p.parentPid === before.initialPid || children.includes(p.parentPid)));
  const pass = !alive && children.length === 0 && webviews.length === 0;
  writeJson(path.join(CERT, 'evidence', 'process-closed.json'), { sessionId: session.sessionId, checkedAt: new Date().toISOString(), initialPid: before.initialPid, initialProcessExited: pass, childPids: children, relatedWebViewPids: webviews.map(p => p.pid) });
  console.log(`Initial process exited: ${pass ? 'PASS' : 'FAIL'}`);
  if (!pass) process.exitCode = 1;
}
function captureAfter() {
  const session = loadSession();
  const beforeProcess = readJson(path.join(CERT, 'evidence', 'process-before.json'));
  const beforeQuote = readJson(path.join(CERT, 'evidence', 'quote-before.json'));
  const closed = readJson(path.join(CERT, 'evidence', 'process-closed.json'));
  if (!closed.initialProcessExited) fail('Initial process closure was not verified');
  const process = selectInstalledProcess();
  if (process.pid === beforeProcess.initialPid) fail('New PID must differ from initial PID');
  const quote = quoteObservation(session);
  const copy = path.join(CERT, 'database', 'sqlite-after.sqlite3');
  consistentBackup(session.sqlitePath, copy);
  const samePath = path.resolve(process.executablePath).toLowerCase() === path.resolve(beforeProcess.executablePath).toLowerCase();
  const comparison = { pidDifferent: process.pid !== beforeProcess.initialPid, executablePathSame: samePath, draftIdSame: quote.draftId === beforeQuote.draftId, quoteNumberSame: quote.quoteNumber === beforeQuote.quoteNumber };
  writeJson(path.join(CERT, 'evidence', 'process-after.json'), { sessionId: session.sessionId, timestamp: new Date().toISOString(), newPid: process.pid, executablePath: process.executablePath, processStartTime: process.processStartTime, comparison });
  writeJson(path.join(CERT, 'evidence', 'quote-after.json'), { ...quote, restoredDraftId: quote.draftId, restoredQuoteNumber: quote.quoteNumber, sqlitePath: session.sqlitePath, sqliteSha256: sha256(copy), fixtureState: session.fixtureState, comparison });
  if (!Object.values(comparison).every(Boolean)) fail(`Restoration comparison failed: ${JSON.stringify(comparison)}`);
  console.log(`Capture after complete.\nNew PID: ${process.pid}\nSame Draft: PASS\nSame quote number: PASS`);
}
async function resultCli() {
  loadSession();
  const values = readJson(RESULTS);
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    for (const name of RESULT_NAMES) {
      const answer = (await rl.question(`${name} [PASS/FAIL/SKIP, Enter keeps current]: `)).trim().toUpperCase();
      if (!answer) continue;
      if (!['PASS', 'FAIL', 'SKIP'].includes(answer)) fail(`Invalid result for ${name}`);
      const observations = (await rl.question('Observations (required for FAIL/SKIP): ')).trim();
      if (answer !== 'PASS' && !observations) fail(`${answer} requires observations`);
      values[name] = { status: answer, observations, recordedAt: new Date().toISOString() };
    }
  } finally { rl.close(); }
  writeJson(RESULTS, values);
  console.log('Manual results saved. No PASS was inferred.');
}
function evidenceState() {
  const session = loadSession();
  const results = readJson(RESULTS);
  const errors = [];
  try { preflight(); } catch (error) { errors.push(error.message); }
  const markerDb = database(session.sqlitePath, true); let marker;
  try { marker = fixtureMarker(markerDb, session.sessionId); } catch (error) { errors.push(error.message); } finally { markerDb.close(); }
  for (const [name, value] of Object.entries(results)) {
    if (!RESULT_NAMES.includes(name)) errors.push(`invalid result key: ${name}`);
    if (value == null) errors.push(`result pending: ${name}`);
    else if (!['PASS', 'FAIL', 'SKIP'].includes(value.status)) errors.push(`invalid result: ${name}`);
    else if (value.status !== 'PASS') errors.push(`result ${value.status}: ${name}`);
  }
  for (const name of SCREENSHOTS) {
    const file = path.join(CERT, 'screenshots', name);
    if (!fs.existsSync(file)) errors.push(`missing screenshot: ${name}`);
    else {
      const stat = fs.lstatSync(file);
      if (!stat.isFile() || stat.isSymbolicLink() || stat.size < 8 || stat.size > 20 * 1024 * 1024) errors.push(`unsafe screenshot: ${name}`);
      else if (!fs.readFileSync(file).subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) errors.push(`not a PNG screenshot: ${name}`);
    }
  }
  let beforeProcess, afterProcess, beforeQuote, afterQuote, closed;
  try {
    beforeProcess = readJson(path.join(CERT, 'evidence', 'process-before.json'));
    afterProcess = readJson(path.join(CERT, 'evidence', 'process-after.json'));
    beforeQuote = readJson(path.join(CERT, 'evidence', 'quote-before.json'));
    afterQuote = readJson(path.join(CERT, 'evidence', 'quote-after.json'));
    closed = readJson(path.join(CERT, 'evidence', 'process-closed.json'));
    if (!closed.initialProcessExited) errors.push('initial process did not exit');
    if (beforeProcess.initialPid === afterProcess.newPid) errors.push('PID did not change');
    if (path.resolve(beforeProcess.executablePath).toLowerCase() !== path.resolve(afterProcess.executablePath).toLowerCase()) errors.push('executable path changed');
    if (beforeQuote.draftId !== afterQuote.restoredDraftId) errors.push('Draft ID changed');
    if (beforeQuote.quoteNumber !== afterQuote.restoredQuoteNumber) errors.push('quote number changed');
    for (const file of ['sqlite-before.sqlite3', 'sqlite-after.sqlite3']) {
      const full = path.join(CERT, 'database', file);
      if (!fs.existsSync(full) || integrity(full) !== 'ok') errors.push(`SQLite integrity failed: ${file}`);
    }
  } catch (error) { errors.push(`evidence missing or invalid: ${error.message}`); }
  if (!marker?.active && session.cleanupState !== 'completed') errors.push('fixture unexpectedly disabled before cleanup');
  return { session, results, errors, marker, beforeProcess, afterProcess, beforeQuote, afterQuote, closed };
}
function validate() {
  const state = evidenceState();
  const report = { checkedAt: new Date().toISOString(), sessionId: state.session.sessionId, status: state.errors.length ? 'INCOMPLETE' : 'PASS', errors: state.errors };
  writeJson(path.join(CERT, 'reports', 'validation-preliminary.json'), report);
  console.log(JSON.stringify(report, null, 2));
  if (state.errors.length) process.exitCode = 1;
}
function report() {
  const state = evidenceState();
  const statuses = Object.values(state.results).filter(Boolean).map(value => value.status);
  const finalStatus = state.errors.length ? (statuses.includes('FAIL') ? 'FAIL' : 'INCOMPLETE') : 'PASS';
  const value = {
    sessionId: state.session.sessionId, operator: state.session.operator, date: new Date().toISOString(),
    version: VERSION, installedExecutable: state.session.installedExecutable, installer: state.session.installer,
    hashes: state.session.hashes, initialPid: state.beforeProcess?.initialPid || null, newPid: state.afterProcess?.newPid || null,
    processExited: state.closed?.initialProcessExited || false, initialDraft: state.beforeQuote?.draftId || null,
    restoredDraft: state.afterQuote?.restoredDraftId || null, initialQuoteNumber: state.beforeQuote?.quoteNumber || null,
    restoredQuoteNumber: state.afterQuote?.restoredQuoteNumber || null,
    decisions: { historical: state.afterQuote?.historicalDecision || null, package: state.afterQuote?.packageDecision || null },
    results: state.results, pricing: { beforeCents: state.beforeQuote?.pricingTotalCents || null, afterCents: state.afterQuote?.pricingTotalCents || null },
    sqliteIntegrity: state.session.sqliteBackupIntegrity, screenshots: SCREENSHOTS.map(name => ({ name, present: fs.existsSync(path.join(CERT, 'screenshots', name)) })),
    fixtureState: state.marker?.active ? 'active' : 'disabled', cleanupState: state.session.cleanupState,
    observations: Object.fromEntries(Object.entries(state.results).filter(([, x]) => x?.observations).map(([k, x]) => [k, x.observations])),
    risks: state.errors, finalStatus
  };
  writeJson(path.join(CERT, 'reports', 'technical-capacity-manual-certification.json'), value);
  const md = `# Technical Capacity manual certification\n\n- Final status: **${finalStatus}**\n- Session: ${value.sessionId}\n- Operator: ${value.operator}\n- Version: ${VERSION}\n- Installed executable: ${value.installedExecutable}\n- Initial PID: ${value.initialPid ?? 'missing'}\n- New PID: ${value.newPid ?? 'missing'}\n- Process exited: ${value.processExited ? 'PASS' : 'NOT PROVEN'}\n- Initial/restored Draft: ${value.initialDraft ?? 'missing'} / ${value.restoredDraft ?? 'missing'}\n- Initial/restored quote: ${value.initialQuoteNumber ?? 'missing'} / ${value.restoredQuoteNumber ?? 'missing'}\n- Fixture: ${value.fixtureState}\n- Cleanup: ${value.cleanupState}\n\n## Risks and missing evidence\n\n${value.risks.length ? value.risks.map(x => `- ${x}`).join('\n') : '- None detected.'}\n`;
  fs.writeFileSync(assertInside(path.join(CERT, 'reports', 'technical-capacity-manual-certification.md'), CERT), md, 'utf8');
  console.log(`Report generated with status ${finalStatus}.`);
}
async function cleanup() {
  const session = loadSession();
  const dryRun = process.argv.includes('--dry-run');
  if (!dryRun && !process.argv.includes('--yes')) {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    try { if ((await rl.question(`Type ${session.sessionId} to remove only this session's QA data: `)).trim() !== session.sessionId) fail('Cleanup cancelled'); } finally { rl.close(); }
  }
  const db = database(session.sqlitePath);
  let counts;
  try {
    const quotes = db.prepare('SELECT id FROM quotes WHERE full_snapshot_json LIKE ?').all(`%${session.sessionId}%`);
    const customers = db.prepare(`SELECT id FROM customers WHERE id LIKE ? AND legacy_payload_json LIKE ?`).all(`qa-tcmc-${session.sessionId}-%`, `%${session.sessionId}%`);
    counts = { quotes: quotes.length, customers: customers.length };
    if (!dryRun) {
      db.exec('BEGIN IMMEDIATE');
      for (const row of quotes) db.prepare('DELETE FROM quotes WHERE id=? AND full_snapshot_json LIKE ?').run(row.id, `%${session.sessionId}%`);
      for (const row of customers) db.prepare('DELETE FROM customers WHERE id=? AND legacy_payload_json LIKE ?').run(row.id, `%${session.sessionId}%`);
      db.prepare('DELETE FROM app_metadata WHERE key=? AND value_json LIKE ?').run(FIXTURE_KEY, `%${session.sessionId}%`);
      db.exec('COMMIT');
      if (fixtureMarker(db, session.sessionId)) fail('Fixture remains active after cleanup');
    }
  } catch (error) { try { db.exec('ROLLBACK'); } catch (_) {} throw error; } finally { db.close(); }
  const cleanupResult = { sessionId: session.sessionId, timestamp: new Date().toISOString(), dryRun, limitedToSession: true, candidates: counts, fixtureDisabled: !dryRun };
  writeJson(path.join(CERT, 'cleanup-result.json'), cleanupResult);
  if (!dryRun) writeJson(SESSION, { ...session, fixtureState: 'disabled', cleanupState: 'completed', cleanedAt: cleanupResult.timestamp });
  console.log(JSON.stringify(cleanupResult, null, 2));
}
function productionGuard({ channel, fixtureActive, testOnlyMode }) {
  if (channel === 'production' && (fixtureActive || testOnlyMode)) fail('Production rejects active QA fixtures and test-only modes');
  return true;
}
async function main() {
  const command = process.argv[2];
  const commands = { prepare, status, 'save-diagnose':saveDiagnose, 'scenario-diagnose':diagnoseScenario, 'capture-before': captureBefore, 'verify-process-closed': verifyClosed, 'capture-after': captureAfter, result: resultCli, validate, report, cleanup };
  if (!commands[command]) fail(`Usage: node scripts/technical-capacity-manual.js ${Object.keys(commands).join('|')}`);
  await commands[command]();
}
if (require.main === module) main().catch(error => { console.error(`Manual certification error: ${error.message}`); process.exitCode = 1; });
module.exports = { BRANCH, CERT, DIRS, FIXTURE_KEY, RESULT_NAMES, SCREENSHOTS, assertInside, evidenceState, newSessionId, productionGuard, validSessionId, scenarioObservation };
