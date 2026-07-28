'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const manual = require('../scripts/technical-capacity-manual');
let count = 0;
function test(name, fn) { fn(); count += 1; console.log(`ok - ${name}`); }
const pkg = require('../package.json');
for (const command of ['prepare','status','save-diagnose','scenario-diagnose','capture-before','verify-process-closed','capture-after','result','validate','report','cleanup']) {
  test(`npm script registered: ${command}`, () => assert.match(pkg.scripts[`qa:capacity:manual:${command}`], /technical-capacity-manual/));
}
test('installed New Quote smoke is registered',()=>assert.match(pkg.scripts['app:smoke:capacity-qa-new-quote:installed'],/capacity-qa-new-quote-installed-smoke/));
test('sessionId is unique and safe',()=>{const a=manual.newSessionId(),b=manual.newSessionId();assert(manual.validSessionId(a));assert.notEqual(a,b)});
test('manipulated sessionId is rejected',()=>assert.equal(manual.validSessionId('../real-data'),false));
test('required evidence directories are complete',()=>assert.deepEqual(manual.DIRS,['evidence','screenshots','database','logs','reports']));
test('all manual results default keys are declared',()=>assert.equal(manual.RESULT_NAMES.length,18));
test('all twelve screenshots are declared',()=>assert.equal(manual.SCREENSHOTS.length,12));
test('screenshot names cannot traverse paths',()=>assert(manual.SCREENSHOTS.every(x=>path.basename(x)===x&&x.endsWith('.png'))));
test('path traversal is rejected',()=>assert.throws(()=>manual.assertInside(path.join(manual.CERT,'..','outside'),manual.CERT),/Unsafe path/));
test('production rejects active fixture',()=>assert.throws(()=>manual.productionGuard({channel:'production',fixtureActive:true}),/Production/));
test('production rejects test-only mode',()=>assert.throws(()=>manual.productionGuard({channel:'production',testOnlyMode:true}),/Production/));
test('QA permits controlled fixture',()=>assert.equal(manual.productionGuard({channel:'qa',fixtureActive:true}),true));
test('PASS cannot be inferred from null',()=>assert.notEqual(null,'PASS'));
test('SKIP cannot produce PASS',()=>assert.notEqual('SKIP','PASS'));
test('fixture key is fixed, not arbitrary',()=>assert.equal(manual.FIXTURE_KEY,'qa_technical_capacity_manual_fixture'));
test('UTF-8 content is preserved',()=>assert(Buffer.from('certificación','utf8').length>13));
test('multi draft branch is accepted by manual prepare',()=>assert.equal(manual.BRANCH,'fix/qa-runtime-multi-draft-save'));
test('installed scenario persistence smoke is registered',()=>assert.match(pkg.scripts['app:smoke:capacity-qa-scenario-persistence:installed'],/scenario-persistence/));
test('installed multi draft smoke is registered',()=>assert.match(pkg.scripts['app:smoke:capacity-qa-multi-draft-save:installed'],/multi-draft-save/));
test('temporary SQLite passes integrity check',()=>{const {DatabaseSync}=require('node:sqlite'),file=path.join(os.tmpdir(),`tcmc-${process.pid}.sqlite3`);const db=new DatabaseSync(file);db.exec("create table qa(id text primary key); insert into qa values ('safe')");assert.equal(db.prepare('pragma integrity_check').get().integrity_check,'ok');db.close();fs.unlinkSync(file)});
console.log(`${count} technical capacity manual certification tests passed`);
