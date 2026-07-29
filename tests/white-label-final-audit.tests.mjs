import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  TEMPLATE, securityAudit, hardcodesAudit, profileAudit, isolationAudit, sqliteAudit,
  runtimeAudit, documentsAudit, releaseAudit, allAudits, createProfile
} from '../scripts/white-label-audit.mjs';

let passed = 0;
function test(name, fn) {
  try { fn(); passed += 1; console.log(`PASS ${name}`); }
  catch (error) { console.error(`FAIL ${name}: ${error.stack || error.message}`); process.exitCode = 1; }
}

test('security scan finds no committed secret material', () => assert.equal(securityAudit().status, 'READY'));
test('hardcode scan classifies legacy data without blocking', () => assert.notEqual(hardcodesAudit().status, 'NOT_READY'));
test('profile template exists and is excluded from profile list', () => {
  assert(fs.existsSync(TEMPLATE));
  assert(!profileAudit().evidence.profiles.includes('_template'));
});
test('profile:create copies a placeholder draft', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'profile-create-'));
  try {
    const target = createProfile('new-client', root);
    assert(fs.existsSync(path.join(target, 'profile.json')));
    assert.equal(JSON.parse(fs.readFileSync(path.join(target, 'profile.json'), 'utf8')).profileId, 'new-client');
  } finally { fs.rmSync(root, { recursive: true, force: true }); }
});
test('profile:create never overwrites', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'profile-create-'));
  try { createProfile('new-client', root); assert.throws(() => createProfile('new-client', root), /already exists/); }
  finally { fs.rmSync(root, { recursive: true, force: true }); }
});
test('profile:create rejects invalid profileId', () => assert.throws(() => createProfile('../client'), /kebab-case/));
test('readiness report preserves warnings and blocks critical failures', () => assert(['READY_WITH_WARNINGS', 'NOT_READY'].includes(allAudits().status)));
test('isolation audit detects no identity collision', () => assert.notEqual(isolationAudit().status, 'NOT_READY'));
test('runtime audit reports physical QA warning without evidence', () => assert(runtimeAudit({ physicalReportPath:path.join(os.tmpdir(), 'missing-lifecycle-report.json') }).warnings.some(item => item.code === 'PHYSICAL_RUNTIME_NOT_EXECUTED')));
test('runtime audit consumes passing installed physical evidence', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'runtime-audit-'));
  const report = path.join(root, 'installed.json');
  try {
    fs.writeFileSync(report, JSON.stringify({ok:true,mode:'installed',installedVersion:'0.3.0-qa.13',dashboardContinueDraftPassed:true,physicalRestartPassed:true,savedStateObserved:true,savingStateCleared:true,cleanupPassed:true,sqliteIntegrity:'ok',consoleErrors:[],unhandledRejections:[],failedResources:[],cspViolations:[],previousPid:10,newPid:11,generatedAt:'2026-07-29T00:00:00.000Z'}));
    assert(!runtimeAudit({ physicalReportPath:report }).warnings.some(item => item.code === 'PHYSICAL_RUNTIME_NOT_EXECUTED'));
  } finally { fs.rmSync(root, { recursive:true, force:true }); }
});
test('documents remain isolated by profile', () => assert.notEqual(documentsAudit().status, 'NOT_READY'));
test('SQLite audit validates integrity controls', () => assert.equal(sqliteAudit().status, 'READY'));
test('release audit validates production restrictions', () => assert.equal(releaseAudit().status, 'READY'));
test('UTF-8 audit sources contain no replacement character', () => {
  for (const file of ['scripts/white-label-audit.mjs', 'tests/white-label-final-audit.tests.mjs']) assert(!fs.readFileSync(file, 'utf8').includes('\uFFFD'));
});
console.log(`${passed} white-label final audit tests passed`);
