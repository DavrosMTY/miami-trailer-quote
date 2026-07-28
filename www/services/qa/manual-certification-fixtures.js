(function(root){
  'use strict';
  const fixtures=Object.freeze({
    schemaVersion:1,
    historical:Object.freeze({
      scenarioId:'historical-analysis',quoteIdPrefix:'qa-tcmc-historical-',trailerId:'trailer-16-ft',
      triggerEquipmentId:'eq-air-conditioner',historicalVersion:'qa-capacity-1',
      currentVersion:'qa-capacity-2',pricingDeltaCents:250000
    }),
    removal:Object.freeze({
      scenarioId:'capacity-package-removal',quoteIdPrefix:'qa-tcmc-removal-',
      package:Object.freeze({packageId:'qa-electrical-12k',name:'QA TEST ONLY Electrical 12 kW',capacity:12000,priceCents:250000}),
      triggerEquipmentId:'eq-air-conditioner',decisions:Object.freeze(['keep','review-later','remove'])
    })
  });
  root.qaManualCertificationFixtures=fixtures;
  if(typeof module!=='undefined'&&module.exports)module.exports=fixtures;
})(typeof window!=='undefined'?window:globalThis);
