import fs from 'node:fs';
import path from 'node:path';
import { parseArgs,validateOptions,safeReleasePath,ROOT,core,writeJson,readJson,sha256,rel,slash,git,commandVersion,run,snapshot,restore,profileVersions,redact } from './release-lib.mjs';

const started=Date.now(), phases=[], artifacts=[], checksums={};
let options, out, logFile, profile, identity, status='FAILED', tests='NOT_RUN', smokes='NOT_RUN', encoding='NOT_RUN', consoleErrors=0, failedResources=0, mojibake=0;
const overlayFiles=['www/index.html','www/services/qa/manual-certification-fixtures.js','www/services/qa/manual-certification-runtime-service.js','generated/active-profile.json','generated/tauri-profile-config.json','generated/runtime-profile.js','generated/branding-assets.json','generated/build-identity.json','generated/storage-layout.json','generated/tauri-icons','www/generated/runtime-profile.js','www/generated/brand-assets'].map(x=>path.join(ROOT,x));
let overlaySnapshot=[];
function log(message){const line=`[${new Date().toISOString()}] ${redact(message)}`;console.log(line);if(logFile){fs.mkdirSync(path.dirname(logFile),{recursive:true});fs.appendFileSync(logFile,line+'\n','utf8')}}
async function phase(name,fn){const at=Date.now();log(`>>> ${name}`);try{await fn();phases.push({name,status:'PASS',durationMs:Date.now()-at});log(`<<< ${name} PASS (${Date.now()-at} ms)`)}catch(error){phases.push({name,status:'FAIL',durationMs:Date.now()-at,error:redact(error.message)});log(`<<< ${name} FAIL: ${error.message}`);throw error}}
function approvedExists(target){try{return readJson(path.join(target,'release-manifest.json')).approvalStatus==='APPROVED'}catch{return false}}
function collect(dir){
  const files=[];for(const entry of fs.readdirSync(dir,{withFileTypes:true})){const full=path.join(dir,entry.name);if(entry.isSymbolicLink())throw new Error(`unexpected symlink artifact: ${full}`);if(entry.isDirectory())files.push(...collect(full));else files.push(full)}return files;
}
function manifestBase(){
  return {profileId:profile?.profileId||options?.profile,companyId:profile?.companyId||'unknown',productName:identity?.productName||profile?.productName||'unknown',appIdentifier:identity?.appIdentifier||profile?.appIdentifier||'unknown',appVersion:options?.version,channel:options?.channel,quotePrefix:profile?.quotePrefix||profile?.businessRules?.quotePrefix||'unknown',databaseFilename:identity?.databaseFilename||profile?.databaseFilename||'unknown',executable:artifacts.find(x=>x.type==='executable')?.path||null,installer:artifacts.find(x=>x.type==='installer')?.path||null,git:{commit:git(['rev-parse','HEAD']),branch:git(['branch','--show-current']),dirty:git(['status','--porcelain'],'').length>0},environment:{node:process.version,npm:commandVersion('npm.cmd',['--version']),rust:commandVersion('rustc',['--version']),cargo:commandVersion('cargo',['--version']),tauri:commandVersion('npm.cmd',['exec','--','tauri','--version'])},versions:profile?profileVersions(profile):{},results:{tests,smokes,encoding,build:artifacts.some(x=>x.type==='executable')?'PASS':options?.dryRun?'NOT_RUN':'FAIL',consoleErrors,failedResources,mojibake},artifacts,checksums,durationMs:Date.now()-started,approvalStatus:status,phases};
}
function report(error=null){
  if(!out)return;const manifest=manifestBase();if(error)manifest.error=redact(error.message);writeJson(path.join(out,'release-manifest.json'),manifest);
  writeJson(path.join(out,'reports','qa-report.json'),{approvalStatus:status,results:manifest.results,phases,error:error?redact(error.message):null});
  fs.mkdirSync(path.join(out,'reports'),{recursive:true});fs.writeFileSync(path.join(out,'reports','qa-report.md'),`# Profile Release QA\n\n- Status: **${status}**\n- Profile: ${manifest.profileId}\n- Version: ${manifest.appVersion}\n- Channel: ${manifest.channel}\n- Tests: ${tests}\n- Smokes: ${smokes}\n- Encoding: ${encoding}\n- Console errors: ${consoleErrors}\n- Failed resources: ${failedResources}\n- Mojibake: ${mojibake}\n${error?`\n## Failure\n\n${redact(error.message)}\n`:''}`,'utf8');
}
try{
  await phase('1. preflight',()=>{options=validateOptions(parseArgs(process.argv.slice(2)));out=safeReleasePath(options.profile,options.version,options.channel);if(approvedExists(out))throw new Error('refusing to overwrite an APPROVED release');if(fs.existsSync(out)&&options.clean)fs.rmSync(out,{recursive:true,force:true});fs.mkdirSync(out,{recursive:true});logFile=path.join(out,'logs','release.log');overlaySnapshot=snapshot(overlayFiles)});
  await phase('2. validate Git',()=>{const dirty=git(['status','--porcelain'],'').length>0;if(dirty&&!options.allowDirty)throw new Error('Git working tree is dirty (use --allow-dirty outside production)')});
  await phase('3. validate profile',()=>{profile=core.resolveProfile(options.profile);identity={...core.resolveBuildIdentity(profile),version:options.version};if(profile.profileId!==options.profile)throw new Error('resolved profile mismatch')});
  await phase('4. validate collisions',()=>core.validateCollisions());
  await phase('5. validate UTF-8',()=>{run('npm.cmd',['run','text:encoding:check']);encoding='PASS'});
  await phase('6. clean profile outputs',()=>{if(options.dryRun)return;const staging=path.join(out,'.staging');fs.rmSync(staging,{recursive:true,force:true});fs.mkdirSync(staging,{recursive:true})});
  await phase('7. generate configuration',()=>{run(process.execPath,['scripts/profile-cli.js','build-config','--profile',options.profile],{env:{BUILD_CHANNEL:options.channel,BUILD_VERSION:options.version}});const resolved=readJson(path.join(ROOT,'generated','active-profile.json'));if(resolved.profileId!==options.profile)throw new Error('resolved config profile mismatch');writeJson(path.join(out,'config','resolved-profile.json'),resolved)});
  await phase('8. generate Tauri overlay',()=>{const overlay=readJson(path.join(ROOT,'generated','tauri-profile-config.json'));overlay.version=options.version;writeJson(path.join(out,'config','tauri-profile-config.json'),overlay)});
  await phase('9. prepare branding',()=>core.validateBrandAssets(profile));
  await phase('10. validate catalog and documents',()=>{core.validateCommercial(profile);for(const name of ['quote-document.json','print-theme.json','terms.json'])if(!fs.existsSync(path.join(core.profileDirectory(options.profile),'documents',name)))throw new Error(`missing document config: ${name}`)});
  await phase('11. execute tests',()=>{if(options.skipTests){tests='SKIPPED';return}if(options.dryRun){tests='NOT_RUN';return}run('npm.cmd',['test']);tests='PASS'});
  await phase('12. execute smokes',()=>{if(options.skipSmokes){smokes='SKIPPED';return}if(options.dryRun){smokes='NOT_RUN';return}run(process.execPath,['scripts/release-smoke.mjs','profile','--profile',options.profile,'--release-dir',out]);smokes='PASS'});
  await phase('13. compile release',()=>{
    if(options.dryRun)return;
    run(process.execPath,['scripts/profile-cli.js','build-config','--profile',options.profile],{env:{BUILD_CHANNEL:options.channel,BUILD_VERSION:options.version}});
    const active=readJson(path.join(ROOT,'generated','active-profile.json')),overlay=readJson(path.join(ROOT,'generated','tauri-profile-config.json'));
    if(active.profileId!==options.profile||active.appIdentifier!==identity.appIdentifier||overlay.identifier!==identity.appIdentifier||overlay.mainBinaryName!==identity.executableName)throw new Error('build overlay identity mismatch after tests');
    overlay.version=options.version;writeJson(path.join(ROOT,'generated','tauri-profile-config.json'),overlay);
    const runtimeFiles=['www/services/qa/manual-certification-fixtures.js','www/services/qa/manual-certification-runtime-service.js'].map(x=>path.join(ROOT,x));
    if(options.channel==='production'){
      const index=path.join(ROOT,'www','index.html');
      const source=fs.readFileSync(index,'utf8').replace(/^<script src="services\/qa\/manual-certification-(?:fixtures|runtime-service)\.js"><\/script>\r?\n/gm,'');
      fs.writeFileSync(index,source,'utf8');for(const file of runtimeFiles)fs.rmSync(file);
      if(runtimeFiles.some(fs.existsSync)||/manual-certification-runtime-service/.test(source))throw new Error('production bundle contains QA runtime harness');
    }else if(options.channel!=='qa')throw new Error('runtime harness releases require qa channel');
    run('npm.cmd',['exec','--','tauri','build','--config','generated/tauri-profile-config.json'],{env:{APP_PROFILE:options.profile}});
  });
  await phase('14. collect artifacts',()=>{if(options.dryRun)return;const base=path.join(ROOT,'src-tauri','target','release'),exe=path.join(base,identity.executableName+'.exe'),nsis=path.join(base,'bundle','nsis');const installers=fs.existsSync(nsis)?fs.readdirSync(nsis).filter(x=>x.endsWith('.exe')).map(x=>path.join(nsis,x)).sort((a,b)=>fs.statSync(b).mtimeMs-fs.statSync(a).mtimeMs):[];if(!fs.existsSync(exe)||!installers[0])throw new Error('expected executable or installer missing');for(const [type,source,name] of [['executable',exe,path.basename(exe)],['installer',installers[0],`${identity.executableName}-${options.version}-setup.exe`]]){const target=path.join(out,'artifacts',type,name);fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(source,target);artifacts.push({type,path:rel(out,target),size:fs.statSync(target).size})}});
  await phase('15. generate checksums',()=>{for(const item of artifacts){const file=path.join(out,item.path);checksums[item.path]=sha256(file)}fs.writeFileSync(path.join(out,'SHA256SUMS.txt'),Object.entries(checksums).map(([file,hash])=>`${hash}  ${file}`).join('\n')+(artifacts.length?'\n':''),'utf8')});
  await phase('16. generate manifest',()=>{status=options.dryRun||options.skipTests||options.skipSmokes?'UNAPPROVED':'APPROVED';writeJson(path.join(out,'release-manifest.json'),manifestBase())});
  await phase('17. generate inventory',()=>writeJson(path.join(out,'artifact-inventory.json'),{profileId:options.profile,version:options.version,channel:options.channel,artifacts}));
  await phase('18. generate QA report',()=>report());
  await phase('19. validate final integrity',()=>{if(!options.dryRun){if(!artifacts.length)throw new Error('artifact inventory is empty');for(const item of artifacts)if(sha256(path.join(out,item.path))!==checksums[item.path])throw new Error(`checksum mismatch: ${item.path}`)}for(const required of ['release-manifest.json','artifact-inventory.json','SHA256SUMS.txt','config/resolved-profile.json','reports/qa-report.md','reports/qa-report.json','build-environment.json'])if(!fs.existsSync(path.join(out,required))&&required!=='build-environment.json')throw new Error(`missing release output: ${required}`)});
  writeJson(path.join(out,'build-environment.json'),{platform:process.platform,arch:process.arch,node:process.version,npm:commandVersion('npm.cmd',['--version']),rust:commandVersion('rustc',['--version']),cargo:commandVersion('cargo',['--version']),tauri:commandVersion('npm.cmd',['exec','--','tauri','--version'])});
  report();log(`Release ${status}: ${slash(path.relative(ROOT,out))}`);
}catch(error){status='FAILED';report(error);console.error(redact(error.stack||error.message));process.exitCode=1}
finally{if(overlaySnapshot.length)restore(overlaySnapshot);if(out)fs.rmSync(path.join(out,'.staging'),{recursive:true,force:true})}
