(function(root){
  'use strict';
  const CODES=Object.freeze({NEW_INSTALL:'new_install_allowed',EXISTING:'existing_database',RESTORE_RECOMMENDED:'restore_recommended',RESTORE_AVAILABLE:'restore_available',MISSING_BLOCKED:'missing_database_blocked',CORRUPT:'corrupt_database',INCOMPATIBLE:'incompatible_schema',MANUAL:'manual_review_required'});
  function automaticRecoveryDecision(input={}){
    const checks={missingDatabase:input.currentDatabaseMissing===true,enabled:input.policyEnabled===true,oneBackup:Number(input.validBackupCount)===1,checksum:input.checksumResult===true,integrity:input.integrityResult==='ok',schema:input.schemaCompatible===true,noIncomplete:input.incompleteOperation!==true,localStorageUnambiguous:input.localStorageAmbiguous!==true};
    const allowed=Object.values(checks).every(Boolean);
    return Object.freeze({code:allowed?'restore_available':'manual_review_required',automaticRestoreAllowed:allowed,recoverable:Boolean(input.validBackupCount),providerRecommendation:allowed?'restore_sqlite':'require_manual_review',backupAvailability:Number(input.validBackupCount)>0,userActionRequired:!allowed,metadata:{checks}});
  }
  const api=Object.freeze({CODES,automaticRecoveryDecision});root.sqliteRecoveryPolicy=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
