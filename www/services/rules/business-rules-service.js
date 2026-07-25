(function(root){
  'use strict';const c=root.appProfile.commercial,clone=v=>JSON.parse(JSON.stringify(v));
  const api=Object.freeze({getQuoteRules:()=>clone(c.quoteRules),getPaymentRules:()=>clone(c.paymentRules),getFinancingRules:()=>clone(c.financingRules),getValidationRules:()=>clone(c.validationRules),getTerms:()=>clone(c.terms.items),isRuleEnabled:name=>Boolean(c.quoteRules.rules?.[name]?.enabled??c.quoteRules.rules?.[name])});
  root.businessRulesService=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
