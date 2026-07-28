'use strict';
const assert=require('assert'),path=require('path');
const installed=require('./technical-capacity-installed');
const config=require('./technical-capacity-certification-config');
const result=installed.resolveInstalledApplication({repoRoot:path.resolve(__dirname,'..'),expectedVersion:config.releaseVersion});
assert.equal(result.version,config.releaseVersion);
console.log(JSON.stringify({installedApplication:true,version:result.version,runtimeSupportAvailable:true,manualCertificationComplete:false,note:'This support smoke does not constitute certification PASS evidence.'},null,2));
