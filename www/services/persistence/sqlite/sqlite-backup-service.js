(function (root) {
  'use strict';
  const TYPES = Object.freeze(['pre_migration','pre_import','manual','scheduled','pre_restore','recovery_snapshot']);
  const AUTO = new Set(['pre_migration','pre_import','scheduled','pre_restore','recovery_snapshot']);
  const QA_DATABASE_URL = 'sqlite:technical-backup-qa.sqlite3';
  const safeReason = value => value && /^[a-z0-9_-]{1,64}$/i.test(value) ? value : null;
  const clone = value => value == null ? value : JSON.parse(JSON.stringify(value));
  function createBackupService(options = {}) {
    const invoke = options.invoke || ((command, payload) => root.__TAURI__.core.invoke(command, payload));
    const profile=options.profile||root.appProfile||(options.databaseUrl===QA_DATABASE_URL?{profileId:'technical-backup-qa',appIdentifier:'com.example.technical.backup.qa',databaseFilename:'technical-backup-qa.sqlite3',backupsSubdirectory:'technical-backups'}:null);
    const db = options.databaseUrl || (profile?.databaseFilename ? `sqlite:${profile.databaseFilename}` : null);
    if(!db)throw new Error('active_profile_database_missing');
    const identity={profileId:profile?.profileId||options.profileId,appIdentifier:profile?.appIdentifier||options.appIdentifier,databaseFilename:db.slice(7),backupsSubdirectory:profile?.backupsSubdirectory||'backups'};
    if(!identity.profileId||!identity.appIdentifier)throw new Error('active_profile_backup_identity_missing');
    const appVersion = options.appVersion || '0.1.0';
    const events = []; let active = null;
    async function operation(kind, fn) { if (active) throw new Error('backup_operation_active'); const id = `op-${Date.now()}`; active={id,kind,startedAt:new Date().toISOString()}; const start=Date.now(); try { const value=await fn(); events.push({operationId:id,type:kind,status:'completed',timestamp:new Date().toISOString(),durationMs:Date.now()-start,backupId:value?.id||value?.backupId||null}); return value; } catch(error) { events.push({operationId:id,type:kind,status:'failed',timestamp:new Date().toISOString(),durationMs:Date.now()-start,reasonCode:String(error?.message||error).split(':')[0]}); throw error; } finally { active=null; } }
    async function createBackup(options = {}) { const type=options.type||'manual'; if(!TYPES.includes(type)) throw new Error('invalid_backup_type'); return operation(type,()=>invoke('sqlite_backup_create',{request:{db,...identity,backupType:type,reason:safeReason(options.reason),appVersion,restorePoint:Boolean(options.restorePoint)}})); }
    const listBackups = () => invoke('sqlite_backup_list',{db,identity});
    const validateBackup = id => operation('validate',()=>invoke('sqlite_backup_validate',{db,id,identity}));
    async function restoreBackup(id, options={}) { if (!options.missingDatabase) await createBackup({type:'pre_restore',reason:'before_restore'}); return operation('restore',()=>invoke('sqlite_backup_restore',{db,id,identity})); }
    const deleteBackup = id => operation('delete',()=>invoke('sqlite_backup_delete',{db,id,identity}));
    async function applyRetentionPolicy(config = {}) { const keep=Number.isInteger(config.keepAutomatic)?config.keepAutomatic:5; const rows=await listBackups(); const valid=rows.filter(x=>x.status==='valid'||x.status==='restored'); const newestValid=valid[0]?.id; const automatic=rows.filter(x=>AUTO.has(x.backupType)).sort((a,b)=>b.createdAt.localeCompare(a.createdAt)); const deletable=automatic.slice(keep).filter(x=>x.id!==newestValid&&!x.restorePoint); const deleted=[]; for(const row of deletable){await deleteBackup(row.id);deleted.push(row.id)} return {ok:true,kept:rows.length-deleted.length,deleted}; }
    function getBackupDiagnostics(){return clone({active,events:events.slice(-50)});}
    return Object.freeze({TYPES,createBackup,listBackups,validateBackup,restoreBackup,deleteBackup,applyRetentionPolicy,getBackupDiagnostics,isWriteBlocked:()=>Boolean(active)});
  }
  const api=Object.freeze({TYPES,QA_DATABASE_URL,createBackupService}); root.sqliteBackup=api;
  if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
