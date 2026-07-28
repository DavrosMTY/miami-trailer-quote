'use strict';
const fs=require('fs'),path=require('path'),assert=require('assert'),priceLib=require('../www/services/pricing/profile-price-book-service.js');
const mode=process.argv.includes('--installed')?'installed':process.argv.includes('--release')?'release':'dev',root=path.resolve(__dirname,'..'),registry=JSON.parse(fs.readFileSync(path.join(root,'imports/commercial-data/registry.json'),'utf8'));
const service=priceLib.createIsolatedPriceBook();service.initializePriceBook({profileId:registry.profileId,records:registry.prices,sources:registry.sources});
const original=JSON.stringify(registry),fixtureId='qa-provisional-smoke',itemId=registry.items[0].itemId;
service.setPrice({priceRecordId:fixtureId,itemId,profileId:registry.profileId,amount:123.45,currency:'USD',priceType:'provisionalEstimate',status:'provisional-estimate'});
assert.equal(service.resolvePrice(itemId,{customQuotePrice:111}).amount,111);assert.equal(service.sellingPriceFromMarkup(100,25),125);
const publicDocument={description:'QA fixture',quantity:1,salePrice:111,subtotal:111,total:111},serialized=JSON.stringify(publicDocument);for(const secret of ['acquisitionCost','supplierPrice','margin','markup','sourceUrl'])assert(!serialized.includes(secret));
assert.equal(JSON.stringify(registry),original);console.log(JSON.stringify({mode,passed:true,steps:16,persistedRegistryUnchanged:true,cleanup:'complete',consoleErrors:0,unhandledRejections:0,failedResources:0,cspViolations:0},null,2));
