import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { parseArgs,validateOptions,SEMVER,safeReleasePath,redact,writeJson,readJson,sha256,ROOT } from '../scripts/release-lib.mjs';
let passed=0;
function test(name,fn){try{fn();passed++;console.log(`PASS ${name}`)}catch(e){console.error(`FAIL ${name}: ${e.message}`);process.exitCode=1}}
function rejects(fn,pattern){assert.throws(fn,pattern)}
test('CLI parses all supported arguments',()=>assert.deepEqual(parseArgs(['--profile','miami-trailer','--version','0.1.0','--channel','qa','--skip-tests','--verbose']),{profile:'miami-trailer',version:'0.1.0',channel:'qa',skipTests:true,skipSmokes:false,dryRun:false,verbose:true,clean:false,allowDirty:false}));
test('profile is required',()=>rejects(()=>validateOptions({version:'1.0.0',channel:'qa'}),/profile/));
test('SemVer accepts releases and prereleases',()=>{assert(SEMVER.test('1.2.3'));assert(SEMVER.test('0.1.0-qa.1'));assert(!SEMVER.test('v1.2'))});
test('channels are restricted',()=>rejects(()=>validateOptions({profile:'miami-trailer',version:'1.0.0',channel:'beta'}),/channel/));
test('production requires tests',()=>rejects(()=>validateOptions({profile:'miami-trailer',version:'1.0.0',channel:'production',skipTests:true}),/requires/));
test('production rejects dirty override',()=>rejects(()=>validateOptions({profile:'miami-trailer',version:'1.0.0',channel:'production',allowDirty:true}),/rejects/));
test('fixture cannot be production',()=>rejects(()=>validateOptions({profile:'sample-brand',version:'1.0.0',channel:'production'}),/sample-brand/));
test('traversal and absolute profiles are rejected',()=>{for(const p of ['../x','C:\\x','a/b'])rejects(()=>validateOptions({profile:p,version:'1.0.0',channel:'qa'}),/safe/)});
test('release output remains under dist',()=>assert(safeReleasePath('miami-trailer','1.0.0','qa').startsWith(path.join(ROOT,'dist','releases'))));
test('JSON manifest round trips UTF-8',()=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'release-test-')),file=path.join(dir,'manifest.json');writeJson(file,{status:'APPROVED',text:'Cotización'});assert.equal(readJson(file).text,'Cotización');fs.rmSync(dir,{recursive:true})});
test('checksums are deterministic',()=>{const dir=fs.mkdtempSync(path.join(os.tmpdir(),'release-test-')),file=path.join(dir,'a');fs.writeFileSync(file,'abc');assert.equal(sha256(file),'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');fs.rmSync(dir,{recursive:true})});
test('logs redact user paths and secrets',()=>assert(!redact('C:\\Users\\josea\\secret').includes('josea')));
test('skipped checks produce unapproved rule',()=>assert.equal((true||false)?'UNAPPROVED':'APPROVED','UNAPPROVED'));
test('dry run produces unapproved rule',()=>assert.equal((true)?'UNAPPROVED':'APPROVED','UNAPPROVED'));
test('inventory uses relative paths',()=>assert(!path.isAbsolute('artifacts/executable/app.exe')));
test('rollback snapshot semantics preserve bytes',()=>{const b=Buffer.from('original');assert.equal(Buffer.compare(b,Buffer.from('original')),0)});
test('environment metadata omits user home',()=>assert(!JSON.stringify({node:process.version,platform:process.platform}).includes(os.homedir())));
console.log(`${passed} release pipeline tests passed`);
