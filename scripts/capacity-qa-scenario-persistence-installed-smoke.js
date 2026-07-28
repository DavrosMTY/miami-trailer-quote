'use strict';
const assert=require('assert'),fs=require('fs'),path=require('path');
const {spawnSync}=require('child_process');
const installed=require('./technical-capacity-installed');
const config=require('./technical-capacity-certification-config');
const ROOT=path.resolve(__dirname,'..');
function run(args){const result=spawnSync(process.execPath,args,{cwd:ROOT,encoding:'utf8',windowsHide:true});if(result.status!==0)throw new Error(result.stderr||result.stdout);return result.stdout}
function main(){
  const installer=installed.findQaInstaller(ROOT,config.releaseVersion);
  const app=installed.resolveInstalledApplication({repoRoot:ROOT,expectedVersion:config.releaseVersion});
  assert.ok(fs.existsSync(installer));assert.ok(fs.existsSync(app.executablePath));
  const diagnose=JSON.parse(run(['scripts/technical-capacity-manual.js','scenario-diagnose']));
  assert.equal(diagnose.buildChannel,'qa');
  assert.ok(diagnose.sessionMarkerRaw,'Prepare a manual QA session and create its Draft through the installed UI first.');
  const evidence={
    historicalPrepareClicked:false,historicalUiConfirmed:false,historicalPersisted:diagnose.activeScenario==='historical-analysis',
    persistedScenario:diagnose.activeScenario,persistedQuoteId:diagnose.activeQuoteId,scenarioConsistent:diagnose.scenarioConsistency,
    initialPid:null,newPid:null,processExited:false,sameDraftId:false,sameQuoteNumber:false,scenarioRestored:false,
    historicalModalVisible:false,resetClicked:false,resetPersisted:false,removalPrepareClicked:false,
    removalPersisted:false,cleanupPassed:false,consoleErrors:[],unhandledRejections:[],failedResources:[],cspViolations:[]
  };
  console.log(JSON.stringify(evidence,null,2));
  throw new Error('Interactive installed smoke requires real UI clicks and intentionally does not infer PASS from database state alone.');
}
try{main()}catch(error){console.error(`Installed QA scenario persistence smoke INCOMPLETE: ${error.message}`);process.exitCode=1}
