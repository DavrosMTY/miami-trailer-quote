'use strict';
const fs=require('fs'); const path=require('path'); const core=require('./profile-core');
const command=process.argv[2]||'validate'; const profileArg=process.argv.indexOf('--profile'); const profileId=profileArg>=0?process.argv[profileArg+1]:(process.env.APP_PROFILE||'miami-trailer');
function generated(profile) {
  const dir=path.join(core.ROOT,'generated'); const webDir=path.join(core.ROOT,'www','generated'); fs.mkdirSync(dir,{recursive:true}); fs.mkdirSync(webDir,{recursive:true});
  const plain=JSON.parse(JSON.stringify(profile)); const channel=process.env.BUILD_CHANNEL||'development',releaseVersion=process.env.BUILD_VERSION||core.resolveBuildIdentity(profile).version;
  if(!['development','qa','production'].includes(channel))throw new Error('invalid BUILD_CHANNEL');
  const source={generated:true,sourceProfile:profile.profileId,buildChannel:channel,releaseVersion,...plain};
  fs.writeFileSync(path.join(dir,'active-profile.json'),JSON.stringify(source,null,2)+'\n','utf8');
  const assets=core.validateBrandAssets(profile), assetDir=path.join(webDir,'brand-assets'), iconDir=path.join(dir,'tauri-icons'); fs.mkdirSync(assetDir,{recursive:true});fs.mkdirSync(iconDir,{recursive:true});
  for(const asset of assets){const source=path.join(core.profileDirectory(profile.profileId),asset.relativePath);fs.copyFileSync(source,path.join(assetDir,path.basename(asset.relativePath)));}
  fs.copyFileSync(path.join(core.profileDirectory(profile.profileId),profile.branding.appIcon),path.join(iconDir,'icon.png'));
  fs.copyFileSync(path.join(core.profileDirectory(profile.profileId),profile.branding.installerIcon),path.join(iconDir,'icon.ico'));
  const identity=core.resolveBuildIdentity(profile), storageLayout=core.getStorageLayout(identity);
  source.buildIdentity=identity; source.storageLayout=storageLayout;
  fs.writeFileSync(path.join(dir,'active-profile.json'),JSON.stringify(source,null,2)+'\n','utf8');
  const tauri={"productName":identity.productName,"mainBinaryName":identity.executableName,"identifier":identity.appIdentifier,"app":{"windows":[{"label":"main","create":false,"url":"index.html","title":identity.productName,"width":1280,"height":860,"minWidth":1024,"minHeight":700,"resizable":true,"center":true,"fullscreen":false}]},"bundle":{"shortDescription":identity.installerName,"publisher":profile.companyName,"icon":["../generated/tauri-icons/icon.png","../generated/tauri-icons/icon.ico"],"windows":{"nsis":{"installerIcon":"../generated/tauri-icons/icon.ico","installMode":"currentUser"}}}};
  fs.writeFileSync(path.join(dir,'tauri-profile-config.json'),JSON.stringify(tauri,null,2)+'\n','utf8');
  const js=`/* generated from ${profile.profileId}; do not edit */\nwindow.__ACTIVE_PROFILE__=${JSON.stringify(source)};\n`;
  fs.writeFileSync(path.join(dir,'runtime-profile.js'),js,'utf8'); fs.writeFileSync(path.join(webDir,'runtime-profile.js'),js,'utf8');
  fs.writeFileSync(path.join(dir,'branding-assets.json'),JSON.stringify({profileId:profile.profileId,assets},null,2)+'\n','utf8');
  fs.writeFileSync(path.join(dir,'build-identity.json'),JSON.stringify(identity,null,2)+'\n','utf8');
  fs.writeFileSync(path.join(dir,'storage-layout.json'),JSON.stringify(storageLayout,null,2)+'\n','utf8');
  return {dir,tauri,identity};
}
try {
  if(command==='list'){for(const id of core.listProfiles()) console.log(id); process.exit(0);}
  core.validateCollisions(); const profile=core.resolveProfile(profileId); core.validateBrandAssets(profile);
  const summary=core.validateCommercial(profile);
  if(command==='validate') console.log(`Profiles valid: ${core.listProfiles().length}; selected=${profileId}; catalog=${summary.catalogVersion}; trailers=${summary.trailers}; equipment=${summary.equipment}; currency=${summary.currency}; rules=${summary.businessRulesVersion}`);
  else if(command==='show') console.log(JSON.stringify({profileId:profile.profileId,productName:profile.productName,currency:profile.currency,catalogVersion:summary.catalogVersion,trailers:summary.trailers,equipment:summary.equipment,pricing:{trailerPriceCount:Object.keys(profile.commercial.basePrices.prices).length,equipmentPriceCount:Object.keys(profile.commercial.equipmentPrices.prices).length,feeCount:profile.commercial.fees.items.length},businessRulesVersion:summary.businessRulesVersion,profile},null,2));
  else if(command==='build-config'){const out=generated(profile);console.log(`Generated profile=${profileId}; identifier=${out.identity.appIdentifier}; executable=${out.identity.executableName}; at ${out.dir}`);}
  else throw new Error(`Unknown profile command: ${command}`);
} catch(error){console.error(error.message);process.exit(1);}
