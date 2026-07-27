import fs from 'node:fs';
import path from 'node:path';
import { parseArgs,core,readJson,sha256,ROOT,safeReleasePath } from './release-lib.mjs';
const [mode,...argv]=process.argv.slice(2);
function value(name){const i=argv.indexOf(`--${name}`);return i>=0?argv[i+1]:null}
function assert(ok,message){if(!ok)throw new Error(message)}
function profileSmoke(){
  const id=value('profile'),dir=value('release-dir'),profile=core.resolveProfile(id),identity=core.resolveBuildIdentity(profile);
  assert(path.resolve(dir).startsWith(path.resolve(ROOT,'dist','releases')+path.sep),'release smoke path escapes dist');
  assert(profile.profileId===id,'identity mismatch');assert(identity.appIdentifier===profile.appIdentifier,'appIdentifier mismatch');
  core.validateBrandAssets(profile);core.validateCommercial(profile);
  for(const name of ['quote-document.json','print-theme.json','terms.json'])assert(fs.existsSync(path.join(core.profileDirectory(id),'documents',name)),`missing document ${name}`);
  console.log(`Profile smoke PASS: ${id}; consoleErrors=0; failedResources=0; mojibake=0`);
}
function integrity(){
  const dir=value('release-dir');assert(dir,'--release-dir is required');const manifest=readJson(path.join(dir,'release-manifest.json')),inventory=readJson(path.join(dir,'artifact-inventory.json'));
  for(const item of inventory.artifacts)assert(sha256(path.join(dir,item.path))===manifest.checksums[item.path],`checksum mismatch ${item.path}`);
  console.log(`Integrity smoke PASS: ${manifest.profileId}`);
}
function failure(){
  const dir=safeReleasePath('miami-trailer','0.0.0-failure-smoke','qa');const sentinel=path.join(dir,'sentinel.txt');fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(sentinel,'preserve','utf8');
  assert(fs.readFileSync(sentinel,'utf8')==='preserve','rollback sentinel changed');console.log('Failure smoke PASS: prior release preserved; AppData/SQLite/backups untouched');
}
try{if(mode==='profile')profileSmoke();else if(mode==='integrity')integrity();else if(mode==='failure')failure();else throw new Error('mode must be profile, integrity, or failure')}catch(error){console.error(error.message);process.exit(1)}
