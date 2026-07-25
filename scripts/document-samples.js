'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),core=require('./profile-core');
const root=core.ROOT,serviceSource=fs.readFileSync(path.join(root,'www/services/documents/quote-document-service.js'),'utf8');
function quote(profile){
  const prefix=profile.quotePrefix;
  return {id:`${profile.profileId}-document-qa`,quoteNumber:`${prefix}-2026-0001`,revision:2,status:'Draft',createdAt:'2026-07-24T12:00:00.000Z',expirationDate:'2026-08-08T12:00:00.000Z',
    customer:{firstName:profile.profileId==='miami-trailer'?'Isolation':'Sample',lastName:'Document QA',businessName:'QA Café',email:'qa@example.com',phone:'5550100200'},
    seller:'QA Sales',branch:(profile.contact.branches||[])[0]||{},trailerConfiguration:{catalogItemSnapshot:{id:'trailer-snapshot',name:'16 ft Trailer Snapshot',sku:'TR-16',unitPrice:30000,subtotal:30000,catalogVersion:profile.commercial.trailers.catalogVersion}},
    equipment:[{id:'eq-snapshot',sku:'EQ-QA',description:'Historical equipment snapshot',quantity:2,unitPrice:1250,subtotal:2500,catalogVersion:profile.commercial.equipment.catalogVersion}],
    fees:[{id:'fee-snapshot',description:'Delivery snapshot',amount:500}],discounts:[{id:'discount-snapshot',description:'Approved discount snapshot',amount:250}],taxes:[{id:'tax-snapshot',description:'Tax snapshot',amount:0}],
    calculationBreakdown:{subtotal:33000,discountTotal:250,taxTotal:0,finalTotal:32750,downPayment:5000,remainingBalance:27750},finalTotal:32750,downPayment:5000,remainingBalance:27750,
    notes:'Unicode QA: café — clean text.',termsAndConditions:profile.documents.terms.items};
}
async function renderProfile(profileId){
  const profile=core.resolveProfile(profileId),record=quote(profile),sandbox={console,Intl,Date,JSON,Object,Array,String,Number,Boolean,RegExp,Promise,appProfile:profile,quoteService:{getById:async id=>id===record.id?record:null}};sandbox.globalThis=sandbox;
  vm.runInNewContext(serviceSource,sandbox,{filename:'quote-document-service.js'});
  const model=await sandbox.quoteDocumentService.buildQuoteDocumentModel(record.id),html=sandbox.quoteDocumentService.renderQuoteDocument(model),pdfName=sandbox.quoteDocumentService.generateQuoteFilename(model);
  const out=path.join(root,'dist','documents',profileId);fs.mkdirSync(out,{recursive:true});
  const logoSource=path.join(core.profileDirectory(profileId),profile.branding.logo),logoTarget=path.join(out,'logo.png');fs.copyFileSync(logoSource,logoTarget);
  const filename=pdfName.replace(/\.pdf$/i,'.print.html'),file=path.join(out,filename);
  fs.writeFileSync(file,html.replace(/generated\/brand-assets\/[^"']+/g,'logo.png'),'utf8');
  return {profileId,file,filename,pdfFilename:pdfName,model,html};
}
async function generate(ids=['miami-trailer','sample-brand']){const results=[];for(const id of ids)results.push(await renderProfile(id));return results}
if(require.main===module)generate().then(results=>console.log(JSON.stringify(results.map(x=>({profileId:x.profileId,file:x.file,pdfFilename:x.pdfFilename,total:x.model.total})),null,2))).catch(error=>{console.error(error);process.exit(1)});
module.exports={quote,renderProfile,generate};
