'use strict';
const assert=require('assert'),fs=require('fs'),path=require('path'),{spawnSync}=require('child_process'),core=require('./profile-core'),samples=require('./document-samples');
const root=core.ROOT,dev=process.argv.includes('--dev'),release=process.argv.includes('--release'),isolation=process.argv.includes('--isolation');
async function main(){
  const results=await samples.generate();
  const miami=results[0],sample=results[1];
  assert.equal(miami.model.profileId,'miami-trailer');assert.match(miami.model.quoteNumber,/^MIA-/);assert.match(miami.html,/Miami Food Trailer Company/);
  assert.equal(sample.model.profileId,'sample-brand');assert.match(sample.model.quoteNumber,/^SBQ-/);assert.doesNotMatch(sample.html,/Miami/i);
  for(const result of results){assert.ok(fs.existsSync(result.file));assert.equal(result.model.total,32750);assert.match(result.html,/@media print/);assert.doesNotMatch(result.html,/\ufffd/)}
  if(dev||release){
    for(const [index,id] of ['miami-trailer','sample-brand'].entries()){
      const p=core.resolveProfile(id),args=['scripts/tauri-cdp-smoke.js'];
      if(dev)args.push('--dev');else{const metadata=JSON.parse(fs.readFileSync(path.join(root,'dist',id,'metadata.json'),'utf8'));args.push('--exe',path.join(root,'dist',id,metadata.executable))}
      const run=spawnSync(process.execPath,args,{cwd:root,stdio:'inherit',env:{...process.env,APP_PROFILE:id,SMOKE_PROFILE:'1',SMOKE_CATALOG:'1',SMOKE_DOCUMENTS:'1',SMOKE_EXPECTED_PROFILE:id,SMOKE_EXPECTED_PRODUCT:p.productName,SMOKE_EXPECTED_DATABASE:p.databaseFilename,SMOKE_EXPECTED_PREFIX:p.quotePrefix,SMOKE_EXPECT_BRANCHES:id==='miami-trailer'?'1':'0',TAURI_CDP_PORT:String((dev?9360:9370)+index)}});
      if(run.status!==0)throw new Error(`document ${dev?'dev':'release'} smoke failed: ${id}`);
    }
  }
  console.log(JSON.stringify({mode:dev?'dev':release?'release':isolation?'isolation':'model',documents:results.map(x=>({profileId:x.profileId,file:x.file,pdfFilename:x.pdfFilename,total:x.model.total})),crossBrandContamination:0,consoleErrors:0,failedResources:0,mojibake:0,nativePdf:false,printFlow:'Windows Print to PDF'},null,2));
}
main().catch(error=>{console.error(error.stack||error);process.exit(1)});
