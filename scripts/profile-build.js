'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto'),{spawnSync,execFileSync}=require('child_process');
const core=require('./profile-core');
const root=core.ROOT, args=process.argv.slice(2), command=args[0]||'show';
const at=args.indexOf('--profile'), profileId=at>=0?args[at+1]:null;
function requireProfile(){if(!profileId)throw new Error('--profile is required');return core.resolveProfile(profileId)}
function run(command,args,env={}){
  const windowsNpm=process.platform==='win32'&&command==='npm.cmd';
  const executable=windowsNpm?'cmd.exe':command,commandArgs=windowsNpm?['/d','/s','/c','npm.cmd',...args]:args;
  const r=spawnSync(executable,commandArgs,{cwd:root,stdio:'inherit',env:{...process.env,...env},shell:false});
  if(r.error)throw r.error;if(r.status!==0)throw new Error(`${command} failed with exit ${r.status}`);
}
function safeOutput(id){if(!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id||''))throw new Error('invalid profileId');const base=path.resolve(root,'dist'),out=path.resolve(base,id);if(!out.startsWith(base+path.sep))throw new Error('output escapes workspace');if(fs.existsSync(out)&&fs.lstatSync(out).isSymbolicLink())throw new Error('profile output symlink is forbidden');return out}
function clean(){const profile=requireProfile(),out=safeOutput(profile.profileId);fs.rmSync(out,{recursive:true,force:true});console.log(`Cleaned build output only: ${out}`)}
function generate(profile){run(process.execPath,['scripts/profile-cli.js','build-config','--profile',profile.profileId]);const active=JSON.parse(fs.readFileSync(path.join(root,'generated','active-profile.json'),'utf8'));if(active.profileId!==profile.profileId||active.appIdentifier!==profile.appIdentifier)throw new Error('generated overlay profile mismatch')}
function packageProfile(){const profile=requireProfile(),identity=core.resolveBuildIdentity(profile),out=safeOutput(profile.profileId);clean();generate(profile);run('npm.cmd',['run','text:encoding:check']);run('npm.cmd',['exec','--','tauri','build','--config','generated/tauri-profile-config.json'],{APP_PROFILE:profile.profileId});
  const exeSource=path.join(root,'src-tauri','target','release',identity.executableName+'.exe');
  const nsisDir=path.join(root,'src-tauri','target','release','bundle','nsis');
  const candidates=fs.readdirSync(nsisDir).filter(x=>x.endsWith('-setup.exe')).map(x=>path.join(nsisDir,x)).sort((a,b)=>fs.statSync(b).mtimeMs-fs.statSync(a).mtimeMs);
  if(!fs.existsSync(exeSource)||!candidates[0])throw new Error('expected package artifacts missing');
  const exeDir=path.join(out,'exe'),installerDir=path.join(out,'nsis');fs.mkdirSync(exeDir,{recursive:true});fs.mkdirSync(installerDir,{recursive:true});
  const exe=path.join(exeDir,identity.executableName+'.exe'),installer=path.join(installerDir,identity.installerFilename);fs.copyFileSync(exeSource,exe);fs.copyFileSync(candidates[0],installer);
  const checksum=file=>crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  const metadata={profileId:identity.profileId,productName:identity.productName,appIdentifier:identity.appIdentifier,version:identity.version,executable:path.relative(out,exe).replace(/\\/g,'/'),installer:path.relative(out,installer).replace(/\\/g,'/'),databaseFilename:identity.databaseFilename,appDataSubdirectory:identity.appDataSubdirectory,buildTimestamp:new Date().toISOString(),gitCommit:execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim(),checksums:{executable:checksum(exe),installer:checksum(installer)}};
  fs.writeFileSync(path.join(out,'metadata.json'),JSON.stringify(metadata,null,2)+'\n','utf8');run('npm.cmd',['run','text:encoding:check']);console.log(JSON.stringify(metadata,null,2));
}
try{
  if(command==='show'){const p=requireProfile(),i=core.resolveBuildIdentity(p);console.log(JSON.stringify({identity:i,storageLayout:core.getStorageLayout(i)},null,2))}
  else if(command==='validate'){core.validateCollisions(['miami-trailer','sample-brand']);for(const id of ['miami-trailer','sample-brand']){const p=core.resolveProfile(id);core.resolveBuildIdentity(p);core.getStorageLayout(core.resolveBuildIdentity(p))}console.log('Profile build isolation valid: miami-trailer, sample-brand')}
  else if(command==='generate')generate(requireProfile());
  else if(command==='clean')clean();
  else if(command==='package')packageProfile();
  else if(command==='dev'){const p=requireProfile();generate(p);run('npm.cmd',['exec','--','tauri','dev','--config','generated/tauri-profile-config.json'],{APP_PROFILE:p.profileId})}
  else throw new Error(`unknown command ${command}`);
}catch(error){console.error(error.message);process.exit(1)}
