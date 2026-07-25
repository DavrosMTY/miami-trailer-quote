(function(root){
  'use strict';
  const component=/^[A-Za-z0-9._-]+$/;
  function getStorageLayout(profile=root.appProfile){
    if(!profile?.profileId||!profile?.appIdentifier)throw new Error('Active profile storage identity is missing');
    for(const key of ['appDataSubdirectory','databaseFilename','backupsSubdirectory','recoverySubdirectory','logsSubdirectory']){
      const value=profile[key];if(!component.test(value||'')||value==='.'||value==='..')throw new Error(`Invalid storage setting: ${key}`);
    }
    const appDataRoot=`$APPDATA/${profile.appIdentifier}`,join=value=>`${appDataRoot}/${value}`;
    return Object.freeze({profileId:profile.profileId,appIdentifier:profile.appIdentifier,configuredAppDataSubdirectory:profile.appDataSubdirectory,productName:profile.productName,appDataRoot,
      databasePath:join(profile.databaseFilename),backupsDirectory:join(profile.backupsSubdirectory),
      recoveryDirectory:join(profile.recoverySubdirectory),logsDirectory:join(profile.logsSubdirectory),
      tempDirectory:join('temp'),importDirectory:join('import'),manifestPath:join(`${profile.recoverySubdirectory}/installation.json`)});
  }
  const layout=getStorageLayout();
  const diagnostics=Object.freeze({profileId:root.appProfile.profileId,appIdentifier:root.appProfile.appIdentifier,productName:root.appProfile.productName,databaseFilename:root.appProfile.databaseFilename,storageRoot:layout.appDataRoot});
  root.profileStorage=Object.freeze({getStorageLayout,layout,diagnostics});
  if(typeof module!=='undefined'&&module.exports)module.exports={getStorageLayout};
})(typeof window!=='undefined'?window:globalThis);
