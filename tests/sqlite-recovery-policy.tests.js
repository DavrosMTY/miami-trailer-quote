const assert=require('assert');const {automaticRecoveryDecision}=require('../www/services/persistence/sqlite/sqlite-recovery-policy.js');
const valid={currentDatabaseMissing:true,policyEnabled:true,validBackupCount:1,checksumResult:true,integrityResult:'ok',schemaCompatible:true,incompleteOperation:false};
const tests=[
 ['automatic recovery allowed',valid,true],
 ['policy must be explicit',{...valid,policyEnabled:false},false],
 ['database must be missing',{...valid,currentDatabaseMissing:false},false],
 ['exactly one valid backup required',{...valid,validBackupCount:2},false],
 ['invalid checksum rejected',{...valid,checksumResult:false},false],
 ['failed integrity rejected',{...valid,integrityResult:'failed'},false],
 ['incompatible backup schema rejected',{...valid,schemaCompatible:false},false],
 ['incomplete operation rejected',{...valid,incompleteOperation:true},false],
 ['newer localStorage ambiguity rejected',{...valid,localStorageAmbiguous:true,localStorageRelation:'newer'},false],
 ['older localStorage ambiguity rejected',{...valid,localStorageAmbiguous:true,localStorageRelation:'older'},false],
 ['no backup requires review',{...valid,validBackupCount:0},false]
];
for(const [name,input,expected] of tests){const result=automaticRecoveryDecision(input);assert.equal(result.automaticRestoreAllowed,expected,name);assert.equal(result.userActionRequired,!expected,name);console.log('ok - '+name)}console.log(`${tests.length} sqlite recovery policy tests passed`);
