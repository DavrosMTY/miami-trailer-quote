'use strict';
const fs=require('fs'); const path=require('path'); const core=require('./profile-core');
const command=process.argv[2]||'validate'; const profileId=process.env.APP_PROFILE||'miami-trailer';
function generated(profile) {
  const dir=path.join(core.ROOT,'generated'); const webDir=path.join(core.ROOT,'www','generated'); fs.mkdirSync(dir,{recursive:true}); fs.mkdirSync(webDir,{recursive:true});
  const plain=JSON.parse(JSON.stringify(profile)); const source={generated:true,sourceProfile:profile.profileId,...plain};
  fs.writeFileSync(path.join(dir,'active-profile.json'),JSON.stringify(source,null,2)+'\n');
  const tauri={"productName":profile.productName,"identifier":profile.appIdentifier,"app":{"windows":[{"label":"main","create":false,"url":"index.html","title":profile.productName,"width":1280,"height":860,"minWidth":1024,"minHeight":700,"resizable":true,"center":true,"fullscreen":false}]},"bundle":{"shortDescription":profile.installerName}};
  fs.writeFileSync(path.join(dir,'tauri-profile-config.json'),JSON.stringify(tauri,null,2)+'\n');
  const js=`/* generated from ${profile.profileId}; do not edit */\nwindow.__ACTIVE_PROFILE__=${JSON.stringify(source)};\n`;
  fs.writeFileSync(path.join(dir,'runtime-profile.js'),js); fs.writeFileSync(path.join(webDir,'runtime-profile.js'),js);
  return {dir,tauri};
}
try {
  if(command==='list'){for(const id of core.listProfiles()) console.log(id); process.exit(0);}
  core.validateCollisions(); const profile=core.resolveProfile(profileId);
  if(command==='validate') console.log(`Profiles valid: ${core.listProfiles().length}; selected=${profileId}`);
  else if(command==='show') console.log(JSON.stringify(profile,null,2));
  else if(command==='build-config'){const out=generated(profile);console.log(`Generated profile=${profileId} at ${out.dir}`);}
  else throw new Error(`Unknown profile command: ${command}`);
} catch(error){console.error(error.message);process.exit(1);}
