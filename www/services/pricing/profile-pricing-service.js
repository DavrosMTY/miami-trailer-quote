(function(root){
  'use strict';const c=root.appProfile.commercial,clone=v=>JSON.parse(JSON.stringify(v)),cents=v=>root.sqliteMoney.decimalToCents(v);
  const price=(map,id)=>Object.prototype.hasOwnProperty.call(map,id)?Object.freeze({decimal:map[id],cents:cents(map[id]),currency:root.appProfile.currency}):null;
  const api=Object.freeze({getTrailerBasePrice:id=>price(c.basePrices.prices,id),getEquipmentPrice:id=>price(c.equipmentPrices.prices,id),getFeaturePrice:id=>price(c.equipmentPrices.featurePrices,id),getFees:()=>clone(c.fees.items),getDiscountRules:()=>clone(c.discounts.items),getTaxRules:()=>clone(c.taxes),getDeliveryRules:()=>clone(c.delivery),getPaymentRules:()=>clone(c.paymentRules),getFinancingRules:()=>clone(c.financingRules),getPricingDiagnostics:()=>({profileId:root.appProfile.profileId,currency:root.appProfile.currency,trailers:Object.keys(c.basePrices.prices).length,equipment:Object.keys(c.equipmentPrices.prices).length})});
  root.profilePricingService=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
