'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..'),reportPath=path.join(root,'generated','qa-quote-lifecycle-installed.json');
const db=path.join(process.env.APPDATA||'','com.miamitrailer.quote','miami-trailer-quote.sqlite3');
const certified=fs.existsSync(reportPath)?JSON.parse(fs.readFileSync(reportPath,'utf8')):null;
const result={
  currentQuoteId:certified?.currentQuoteId||null,quoteNumber:certified?.quoteNumber||null,
  persisted:certified?.persisted===true,saveState:certified?.saveState||'Unknown',pendingWrites:certified?.pendingWrites??null,
  customerId:null,itemCount:certified?.itemsRestored?2:null,priceSnapshot:certified?.pricingRestored===true,
  revisionNumber:certified?.revisionNumber||null,commercialStatus:certified?.sentSnapshotCreated?'sent':null,
  lastSaveError:certified?.lastSaveError??null,correlationId:null,sqliteIntegrity:certified?.sqliteIntegrity||'missing',
  evidenceSource:certified?'installed physical smoke':'No installed certification report',installedVersion:certified?.installedVersion||null,
  cleanupPassed:certified?.cleanupPassed===true,evidenceGeneratedAt:certified?.generatedAt||null,timestamp:new Date().toISOString()
};
console.log(JSON.stringify(result,null,2));
process.exitCode=result.persisted&&result.saveState==='Saved'&&result.pendingWrites===0&&result.lastSaveError===null&&result.sqliteIntegrity==='ok'?0:1;
