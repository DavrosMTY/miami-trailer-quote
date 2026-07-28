(function(root){
  'use strict';
  const VERSION='1.0.0',CONFIDENCE=Object.freeze(['verified-catalog','derived','profile-estimate','incomplete','manual-review']),STATUSES=Object.freeze(['not-applicable','complete','compatible','near-limit','insufficient','incomplete','review-required','conflicting']);
  const own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k),clone=v=>v==null?v:JSON.parse(JSON.stringify(v)),safeId=v=>typeof v==='string'&&/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(v);
  const config=()=>root.appProfile?.technicalCapacity||{schemaVersion:1,analysisVersion:VERSION,capacityRulesVersion:'0.0.0',profileId:root.appProfile?.profileId,packages:{electrical:[],gas:[],ventilation:[],plumbing:[]},trailers:[],calculationRules:{}};
  const catalog=()=>root.profileCatalogService;
  const numeric=(value,{allowZero=true,max=1e9}={})=>typeof value==='number'&&Number.isFinite(value)&&Number.isSafeInteger(value*1000000)&&value>=0&&(allowZero||value>0)&&value<=max?value:null;
  function normalizeUnit(value,unit){
    const n=numeric(value);if(n===null)throw new TypeError('Technical value must be a finite, non-negative safe number.');
    const table={inches:['inches',1],feet:['inches',12],pounds:['pounds',1],watts:['watts',1],kilowatts:['watts',1000],volts:['volts',1],amps:['amps',1],'btu-per-hour':['btu-per-hour',1],gallons:['gallons',1]};
    const row=table[unit];if(!row)throw new TypeError('Unsupported technical unit.');const result=n*row[1];if(!Number.isSafeInteger(result*1000000)||result>1e9)throw new RangeError('Technical value overflow.');
    return Object.freeze({value:result,unit:row[0],sourceValue:n,sourceUnit:unit});
  }
  function metadata(item,kind){
    if(!item)return null;const technical=clone(item.technical||item.metadata?.technical||{});
    if(kind==='equipment'&&item.dimensions&&!technical.dimensions)technical.dimensions={widthInches:item.dimensions.widthInches??item.dimensions.widthIn,depthInches:item.dimensions.depthInches??item.dimensions.depthIn,heightInches:item.dimensions.heightInches??item.dimensions.heightIn};
    technical.technicalDataStatus=technical.technicalDataStatus||'incomplete';technical.technicalDataSource=technical.technicalDataSource||item.metadata?.source||'catalog';technical.technicalDataVersion=technical.technicalDataVersion||item.catalogVersion||'unknown';return technical;
  }
  function registryEquipment(id){const r=root.profileTechnicalDataRegistryService?.getEquipmentTechnicalData?.(id);return r?.status==='verified'?{...clone(r),technicalDataStatus:r.status,technicalDataSource:r.provenance?.sourceId||'technical-registry',technicalDataVersion:r.technicalDataVersion,lastVerifiedDate:r.verification?.verifiedAt||null,confidence:'verified-catalog'}:null}
  function getEquipmentTechnicalMetadata(id){if(!safeId(id))return null;return registryEquipment(id)||metadata(catalog()?.getEquipmentById(id),'equipment')}
  function getTrailerTechnicalMetadata(id){if(!safeId(id))return null;const item=catalog()?.getTrailerById(id),verified=root.profileTechnicalDataRegistryService?.getTrailerTechnicalData?.(id),configured=config().trailers?.find(x=>x.trailerId===id);return item?{...metadata(item,'trailer'),...(verified?.status==='verified'?clone(verified):clone(configured||{}))}:null}
  function items(quote){return (quote?.equipment?.items||quote?.equipment||[]).slice(0,500).map(x=>{const id=x.equipmentId||x.catalogItemId||x.id,historical=x.technicalDataSnapshot||x.snapshot?.technicalData;return{id,quantity:Number.isInteger(x.quantity)&&x.quantity>0&&x.quantity<=99?x.quantity:1,item:x,meta:historical?metadata(historical,'equipment'):getEquipmentTechnicalMetadata(id)||metadata(x.snapshot||x,'equipment')}}).filter(x=>safeId(x.id)&&x.meta)}
  function base(domain,status='incomplete',confidence='incomplete'){return{domain,status,confidence,knownValues:{},derivedValues:{},missingFields:[],sourceItems:[],sourceVersions:[],warnings:[],recommendations:[]}}
  const source=(r,x)=>{r.sourceItems.push({equipmentId:x.id,quantity:x.quantity,sourceType:x.meta.technicalDataSource||'legacy-existing-data',technicalDataVersion:x.meta.technicalDataVersion||'unknown',confidence:x.meta.confidence||(x.meta.technicalDataStatus==='verified'?'verified-catalog':'incomplete'),missingFields:[],conflicts:[],lastVerifiedDate:x.meta.lastVerifiedDate||null});r.sourceVersions.push(x.meta.technicalDataVersion||'unknown')};
  const finish=r=>{r.missingFields=[...new Set(r.missingFields)];r.sourceVersions=[...new Set(r.sourceVersions)];r.warnings=[...new Set(r.warnings)];return r};
  function analyzeElectricalCapacity(quote){
    const r=base('electrical'),selected=items(quote).filter(x=>x.meta.electrical?.required===true||x.item?.snapshot?.requiresElectricity===true);if(!selected.length)return finish({...r,status:'not-applicable',confidence:'verified-catalog'});
    let watts=0;const voltageGroups={},phaseGroups={},dedicated=[],incomplete=[];r.knownValues.equipmentCount=selected.reduce((s,x)=>s+x.quantity,0);
    for(const x of selected){source(r,x);const e=x.meta.electrical||{},w=numeric(e.watts),v=numeric(e.voltage),a=numeric(e.amperage),phase=e.phase;
      if(w!==null)watts+=w*x.quantity;else if(v!==null&&a!==null&&config().calculationRules?.electrical?.deriveWattsFromVoltsAmps===true&&(!phase||phase==='single')){const d=v*a*x.quantity;watts+=d;r.derivedValues.connectedLoadWatts=(r.derivedValues.connectedLoadWatts||0)+d}else{r.missingFields.push(`${x.id}.electrical.watts`);incomplete.push(x.id)}
      if(v!==null){const key=String(v);voltageGroups[key]=voltageGroups[key]||{equipmentCount:0,knownAmps:0,missingAmps:0};voltageGroups[key].equipmentCount+=x.quantity;if(a!==null)voltageGroups[key].knownAmps+=a*x.quantity;else voltageGroups[key].missingAmps+=x.quantity}else r.missingFields.push(`${x.id}.electrical.voltage`);
      if(phase)phaseGroups[String(phase)]=(phaseGroups[String(phase)]||0)+x.quantity;else r.missingFields.push(`${x.id}.electrical.phase`);if(e.dedicatedCircuit)dedicated.push(x.id)}
    r.knownValues.connectedLoadWatts=watts;r.knownValues.voltageGroups=voltageGroups;r.knownValues.phaseGroups=phaseGroups;r.knownValues.dedicatedCircuitEquipment=dedicated;r.knownValues.incompleteEquipment=incomplete;r.status=r.missingFields.length?'incomplete':'complete';r.confidence=r.missingFields.length?'incomplete':Object.keys(r.derivedValues).length?'derived':'verified-catalog';return finish(r);
  }
  function analyzeGasCapacity(quote){
    const r=base('gas'),selected=items(quote).filter(x=>x.meta.gas?.required===true||x.item?.snapshot?.requiresGas===true);if(!selected.length)return finish({...r,status:'not-applicable',confidence:'verified-catalog'});
    let total=0;const fuels=new Set(),missing=[];for(const x of selected){source(r,x);const g=x.meta.gas||{},b=numeric(g.btuPerHour);(g.fuelTypes||[]).slice(0,10).forEach(f=>fuels.add(String(f)));if(b===null){missing.push(x.id);r.missingFields.push(`${x.id}.gas.btuPerHour`)}else total+=b*x.quantity}
    r.knownValues={equipmentCount:selected.reduce((s,x)=>s+x.quantity,0),btuPerHour:total,fuelTypes:[...fuels].sort(),equipmentWithoutBtu:missing};r.status=missing.length?'review-required':'complete';r.confidence=missing.length?'manual-review':'verified-catalog';if(fuels.size>1)r.warnings.push('Fuel compatibility must be reviewed.');return finish(r);
  }
  function analyzeVentilationCapacity(quote){
    const r=base('ventilation'),selected=items(quote).filter(x=>x.meta.ventilation?.required===true||x.item?.snapshot?.requiresVentilation===true||x.item?.snapshot?.ventilationRequired===true);if(!selected.length)return finish({...r,status:'not-applicable',confidence:'verified-catalog'});
    let equipmentWidth=0,hood=0;const missing=[];for(const x of selected){source(r,x);const v=x.meta.ventilation||{},w=numeric(v.equipmentWidthInches??x.meta.dimensions?.widthInches),left=numeric(v.clearanceLeftInches),right=numeric(v.clearanceRightInches);if(w===null){missing.push(x.id);r.missingFields.push(`${x.id}.ventilation.equipmentWidthInches`);continue}equipmentWidth+=w*x.quantity;if(left!==null&&right!==null)hood+=(w+left+right)*x.quantity;else{const margin=numeric(config().calculationRules?.ventilation?.clearanceEachSideInches);if(margin!==null){hood+=(w+margin*2)*x.quantity;r.confidence='profile-estimate'}else r.missingFields.push(`${x.id}.ventilation.clearances`)}}
    r.knownValues={equipmentCount:selected.reduce((s,x)=>s+x.quantity,0),linearEquipmentWidthInches:equipmentWidth,equipmentWithoutWidth:missing};if(hood){r.derivedValues.estimatedHoodLengthInches=hood;r.derivedValues.disclaimer='Planning estimate only'}r.status=r.missingFields.length?'review-required':'complete';r.confidence=r.missingFields.length?'manual-review':r.confidence==='profile-estimate'?'profile-estimate':'derived';return finish(r);
  }
  function analyzeSpaceCapacity(quote){
    const r=base('space'),selected=items(quote),trailer=getTrailerTechnicalMetadata(quote?.trailer?.trailerId||quote?.trailerConfiguration?.catalogItemId||quote?.trailerConfiguration?.id);if(!selected.length)return finish({...r,status:'not-applicable',confidence:'verified-catalog'});
    let occupied=0;const sides={},unplaced=[];for(const x of selected){source(r,x);const width=numeric(x.meta.dimensions?.widthInches),side=x.meta.placement?.sidePreference;if(width===null)r.missingFields.push(`${x.id}.dimensions.widthInches`);else occupied+=width*x.quantity;if(side&&width!==null)sides[side]=(sides[side]||0)+width*x.quantity;else unplaced.push(x.id)}
    const usable=numeric(trailer?.usableInteriorLengthInches),reserved=numeric(trailer?.reservedSpaceInches)||0;r.knownValues={knownOccupiedInches:occupied,occupiedByAssignedSide:sides,unplacedEquipment:unplaced};if(usable!==null){r.knownValues.usableInteriorLengthInches=usable;r.knownValues.reservedSpaceInches=reserved;r.derivedValues.knownRemainingInches=usable-reserved-occupied}else r.missingFields.push('trailer.usableInteriorLengthInches');if(unplaced.length){r.warnings.push('Layout review required');r.missingFields.push('equipment.placement.sidePreference')}r.status=usable!==null&&occupied+reserved>usable?'insufficient':r.missingFields.length?'review-required':'compatible';r.confidence=r.missingFields.length?'manual-review':'derived';return finish(r);
  }
  function analyzeWeightCapacity(quote){
    const r=base('weight'),selected=items(quote),trailer=getTrailerTechnicalMetadata(quote?.trailer?.trailerId||quote?.trailerConfiguration?.catalogItemId||quote?.trailerConfiguration?.id);if(!selected.length)return finish({...r,status:'not-applicable',confidence:'verified-catalog'});
    let weight=0;const missing=[];for(const x of selected){source(r,x);const w=numeric(x.meta.weight?.weightLbs);if(w===null){missing.push(x.id);r.missingFields.push(`${x.id}.weight.weightLbs`)}else weight+=w*x.quantity}const capacity=numeric(trailer?.maximumEquipmentWeightLbs??trailer?.payloadCapacityLbs);r.knownValues={knownEquipmentWeightLbs:weight,equipmentWithoutWeight:missing};if(capacity!==null){r.knownValues.knownTrailerCapacityLbs=capacity;r.derivedValues.knownMarginLbs=capacity-weight}else r.missingFields.push('trailer.maximumEquipmentWeightLbs');r.warnings.push('Known equipment weight only; not final trailer weight.');r.status=capacity!==null&&weight>capacity?'insufficient':r.missingFields.length?'incomplete':'compatible';r.confidence=r.missingFields.length?'incomplete':'derived';return finish(r);
  }
  function analyzePlumbingCapacity(quote){
    const r=base('plumbing'),selected=items(quote).filter(x=>{const p=x.meta.plumbing||{};return p.freshWaterRequired||p.drainRequired||p.hotWaterRequired||/sink|fixture/i.test(x.item?.snapshot?.categoryId||'')});if(!selected.length)return finish({...r,status:'not-applicable',confidence:'verified-catalog'});
    const fresh=[],drain=[],hot=[],unknown=[];for(const x of selected){source(r,x);const p=x.meta.plumbing||{};if(p.freshWaterRequired)fresh.push(x.id);if(p.drainRequired)drain.push(x.id);if(p.hotWaterRequired)hot.push(x.id);if(p.estimatedDemand==null){unknown.push(x.id);r.missingFields.push(`${x.id}.plumbing.estimatedDemand`)}}
    r.knownValues={freshWaterEquipment:fresh,drainEquipment:drain,hotWaterEquipment:hot,unknownDemandEquipment:unknown};r.warnings.push('Tank sizing requires technical review.');r.status='review-required';r.confidence='manual-review';return finish(r);
  }
  const analyzers={electrical:analyzeElectricalCapacity,gas:analyzeGasCapacity,ventilation:analyzeVentilationCapacity,space:analyzeSpaceCapacity,weight:analyzeWeightCapacity,plumbing:analyzePlumbingCapacity};
  function packagePrice(p){
    const resolved=root.profilePricingService?.getEquipmentPrice?.(p.priceId||p.packageId);
    return resolved&&Number.isSafeInteger(resolved.cents)&&resolved.cents>=0?resolved:null;
  }
  function eligiblePackage(domain,p){
    return Boolean(p&&safeId(p.packageId)&&p.domain!==false&&p.active!==false&&p.status!=='incomplete'&&p.technicalDataStatus!=='incomplete'&&numeric(p.capacity,{allowZero:false})!==null&&packagePrice(p));
  }
  function demandFor(domain,analysis){
    return domain==='electrical'?analysis.electrical?.knownValues.connectedLoadWatts:domain==='gas'?analysis.gas?.knownValues.btuPerHour:domain==='ventilation'?analysis.ventilation?.derivedValues.estimatedHoodLengthInches:domain==='weight'?analysis.weight?.knownValues.knownEquipmentWeightLbs:null;
  }
  function compareAvailablePackages(analysis){
    const compatible=[],insufficient=[];
    for(const [domain,list] of Object.entries(config().packages||{})){
      const demand=demandFor(domain,analysis);
      for(const p of list||[]){
        if(!eligiblePackage(domain,p)||demand==null)continue;
        const cap=p.capacity,price=packagePrice(p);
        const row={domain,packageId:p.packageId,name:p.name||'Capacity package',capacity:cap,demand,margin:cap-demand,priceCents:price.cents,currency:price.currency,confidence:'verified-catalog',limitations:clone(p.limitations||[])};
        (cap>=demand?compatible:insufficient).push(row);
      }
    }
    return{compatiblePackages:compatible,insufficientPackages:insufficient};
  }
  function previewCapacityRecommendations(analysis,recommendation,current={}){
    const selected=recommendation||analysis?.recommendations?.[0]||null,currentTotalCents=Number.isSafeInteger(current.currentTotalCents)?current.currentTotalCents:0;
    if(!selected)return{quoteChanged:false,applicable:false,message:'No compatible package available',reviewMessage:'Technical review required',limitations:['Incomplete data or no complete active package']};
    const price=packagePrice((config().packages?.[selected.domain]||[]).find(x=>x.packageId===selected.packageId));
    const delta=price?.cents||0;
    return{quoteChanged:false,applicable:Boolean(price),recommendation:clone(selected),currentPackage:clone(current.currentPackage||null),recommendedPackage:{packageId:selected.packageId,name:selected.name,capacity:selected.capacity},problem:selected.reason,demand:selected.demand,capacity:selected.capacity,margin:selected.margin,currentTotalCents,packageChangeCents:delta,newTotalCents:currentTotalCents+delta,priceSource:'profilePricingService',pricingDeltaSource:'quoteCalculationEngine',missingData:clone(analysis?.missingData||[]),limitations:clone(selected.limitations||[]),confidence:selected.confidence};
  }
  function capacityState(q){const tc=q.technicalCapacity=q.technicalCapacity||{};tc.selectedPackages=Array.isArray(tc.selectedPackages)?tc.selectedPackages:[];tc.acceptedRecommendationIds=tc.acceptedRecommendationIds||[];tc.dismissedRecommendationIds=tc.dismissedRecommendationIds||[];tc.pendingRecommendationIds=tc.pendingRecommendationIds||[];tc.decisions=tc.decisions||[];tc.previousAnalysisSnapshots=tc.previousAnalysisSnapshots||[];return tc}
  function applyCapacityRecommendation(quoteState,recommendation,context={}){
    if(!recommendation||!safeId(recommendation.packageId)||!safeId(recommendation.domain))throw new Error('Unknown capacity recommendation.');
    const known=(config().packages?.[recommendation.domain]||[]).find(x=>x.packageId===recommendation.packageId);
    if(!known)throw new Error('Unknown capacity package.');if(!eligiblePackage(recommendation.domain,known))throw new Error('Capacity package is incomplete, inactive, invalid, or has no profile price.');if(context.blockingConflict)throw new Error('Blocking capacity conflict requires review.');
    const q=clone(quoteState),tc=capacityState(q),id=recommendation.recommendationId||`${recommendation.domain}:${known.packageId}`;
    if(tc.selectedPackages.some(x=>x.packageId===known.packageId)){tc.acceptedRecommendationIds=[...new Set([...tc.acceptedRecommendationIds,id])];return q}
    const appliedAt=new Date().toISOString(),previousTotalCents=Number.isSafeInteger(q.pricing?.finalTotalCents)?q.pricing.finalTotalCents:0,price=packagePrice(known);
    const snapshot={previousPackageId:tc.selectedPackages.find(x=>x.domain===recommendation.domain)?.packageId||null,previousAnalysis:clone(tc.historicalAnalysis||context.analysis||null),previousPricing:clone(q.pricing||null),previousTotalCents,recommendationId:id,packageId:known.packageId,capacityRulesVersion:config().capacityRulesVersion,catalogVersion:context.catalogVersion||tc.historicalAnalysis?.catalogVersion||'unknown',technicalMetadataVersions:clone(context.technicalMetadataVersions||tc.historicalAnalysis?.technicalMetadataVersions||{}),appliedAt,sourceProfileId:root.appProfile?.profileId};
    tc.previousAnalysisSnapshots.push(snapshot);tc.selectedPackages=tc.selectedPackages.filter(x=>x.domain!==recommendation.domain);tc.selectedPackages.push({domain:recommendation.domain,packageId:known.packageId,name:known.name||'Capacity package',packageVersion:known.version||known.technicalDataVersion||'unknown',appliedAt,priceCents:price.cents,priceSource:'profilePricingService'});
    tc.acceptedRecommendationIds=[...new Set([...tc.acceptedRecommendationIds,id])];tc.pendingRecommendationIds=tc.pendingRecommendationIds.filter(x=>x!==id);tc.dismissedRecommendationIds=tc.dismissedRecommendationIds.filter(x=>x!==id);
    const newTotalCents=previousTotalCents+price.cents;snapshot.appliedPackageSnapshot=clone(known);snapshot.newPricing=clone(q.pricing||null);snapshot.pricingDeltaCents=price.cents;snapshot.newTotalCents=newTotalCents;snapshot.confidence=recommendation.confidence;snapshot.knownValues=clone(context.analysis?.[recommendation.domain]?.knownValues||{});snapshot.missingData=clone(context.analysis?.missingData||[]);snapshot.limitations=clone(recommendation.limitations||[]);
    tc.decisions.push({recommendationId:id,decision:'accepted',at:appliedAt});return q;
  }
  function decideCapacityRecommendation(quoteState,recommendationId,decision,reason=''){
    if(!safeId(String(recommendationId).replace(':','-'))||!['keep-current','review-later'].includes(decision))throw new Error('Invalid capacity decision.');
    const q=clone(quoteState),tc=capacityState(q),at=new Date().toISOString();tc.decisions.push({recommendationId,decision,reason:String(reason||'').slice(0,500),at});
    if(decision==='review-later'){tc.pendingRecommendationIds=[...new Set([...tc.pendingRecommendationIds,recommendationId])]}else{tc.dismissedRecommendationIds=[...new Set([...tc.dismissedRecommendationIds,recommendationId])];tc.pendingRecommendationIds=tc.pendingRecommendationIds.filter(x=>x!==recommendationId)}
    return q;
  }
  function removeCapacityPackage(quoteState,packageId){
    if(quoteState?.sourceProfileId&&quoteState.sourceProfileId!==root.appProfile?.profileId)throw new Error('Quote belongs to another profile.');
    if(!safeId(packageId))throw new Error('Invalid capacity package.');
    const q=clone(quoteState),tc=capacityState(q),current=tc.selectedPackages.find(x=>x.packageId===packageId);if(!current)throw new Error('Capacity package is not selected.');
    const at=new Date().toISOString(),previousTotalCents=Number.isSafeInteger(q.pricing?.finalTotalCents)?q.pricing.finalTotalCents:0,priceCents=Number.isSafeInteger(current.priceCents)&&current.priceCents>=0?current.priceCents:0;
    tc.previousAnalysisSnapshots.push({action:'remove',previousPackageId:packageId,previousAnalysis:clone(tc.historicalAnalysis||null),previousPricing:clone(q.pricing||null),previousTotalCents,appliedPackageSnapshot:clone(current),appliedAt:at,sourceProfileId:root.appProfile?.profileId});
    tc.selectedPackages=tc.selectedPackages.filter(x=>x.packageId!==packageId);tc.decisions.push({packageId,decision:'removed',at});if(q.pricing){q.pricing.finalTotalCents=Math.max(0,previousTotalCents-priceCents);q.pricing.calculatedTotalCents=Math.max(0,(Number.isSafeInteger(q.pricing.calculatedTotalCents)?q.pricing.calculatedTotalCents:previousTotalCents)-priceCents)}return q;
  }
  function decideHistoricalAnalysis(quoteState,decision,currentAnalysis){
    if(!['keep','recalculate'].includes(decision))throw new Error('Invalid historical analysis decision.');
    if(quoteState?.sourceProfileId&&quoteState.sourceProfileId!==root.appProfile?.profileId)throw new Error('Quote belongs to another profile.');
    const q=clone(quoteState),tc=capacityState(q),at=new Date().toISOString(),current=clone(currentAnalysis);
    if(!current?.technicalCapacityAnalysis)throw new Error('Current analysis is unavailable.');
    const previous=clone(tc.historicalAnalysis);if(!previous)throw new Error('Historical snapshot is unavailable.');
    const versionKey=[current.analysisVersion,current.capacityRulesVersion,current.catalogVersion,...Object.keys(analyzers).map(x=>(current[x]?.sourceVersions||[]).join('|'))].join('::');
    tc.historicalDecision=decision;tc.historicalDecisionVersion=versionKey;tc.decisions.push({decision:decision==='keep'?'keep-historical':'recalculated',at,versionKey});
    if(decision==='recalculate'){tc.previousAnalysisSnapshots.push({action:'recalculate',previousAnalysis:previous,previousPricing:clone(q.pricing||null),previousTotalCents:q.pricing?.finalTotalCents||0,appliedAt:at,sourceProfileId:root.appProfile?.profileId});tc.historicalAnalysis=current;tc.analysisVersion=current.analysisVersion;tc.capacityRulesVersion=current.capacityRulesVersion;tc.lastAnalyzedAt=current.analyzedAt;tc.metadataChanges=[];tc.domainStatuses=Object.fromEntries(Object.keys(analyzers).map(x=>[x,current[x].status]));tc.knownValues=Object.fromEntries(Object.keys(analyzers).map(x=>[x,current[x].knownValues]));tc.derivedValues=Object.fromEntries(Object.keys(analyzers).map(x=>[x,current[x].derivedValues]));tc.missingData=current.missingData;tc.recommendations=current.recommendations;tc.blockingReviews=current.blockingReviews}
    return q;
  }
  function decidePackageRemoval(quoteState,packageId,decision){
    if(!safeId(packageId)||!['keep','review-later'].includes(decision))throw new Error('Invalid package decision.');
    const q=clone(quoteState),tc=capacityState(q);if(!tc.selectedPackages.some(x=>x.packageId===packageId))throw new Error('Capacity package is not selected.');
    const at=new Date().toISOString();tc.decisions.push({packageId,decision:decision==='keep'?'package-kept':'package-review-later',at});
    if(decision==='review-later')tc.pendingRecommendationIds=[...new Set([...tc.pendingRecommendationIds,`remove:${packageId}`])];else tc.pendingRecommendationIds=tc.pendingRecommendationIds.filter(x=>x!==`remove:${packageId}`);
    return q;
  }
  function detectMetadataChanges(historical,current){
    if(!historical||!current)return[];const changes=[];
    if(historical.catalogVersion!==current.catalogVersion)changes.push({domain:'catalog',message:'Trailer capacity data changed'});
    if(historical.capacityRulesVersion!==current.capacityRulesVersion)changes.push({domain:'capacity',message:'Trailer capacity data changed'});
    for(const domain of Object.keys(analyzers)){const before=(historical[domain]?.sourceVersions||[]).join('|'),after=(current[domain]?.sourceVersions||[]).join('|');if(before!==after)changes.push({domain,message:`${domain[0].toUpperCase()+domain.slice(1)} metadata changed`})}
    return changes;
  }
  function analyzeQuoteCapacity(quote){
    if(quote?.sourceProfileId&&quote.sourceProfileId!==root.appProfile?.profileId)throw new Error('Quote belongs to another profile.');const domains={};for(const [name,fn] of Object.entries(analyzers))domains[name]=fn(quote);const compared=compareAvailablePackages(domains),missingData=Object.values(domains).flatMap(x=>x.missingFields.map(field=>({domain:x.domain,field}))),warnings=[...new Set(Object.values(domains).flatMap(x=>x.warnings))],blockingReviews=Object.values(domains).filter(x=>x.status==='insufficient'||x.status==='conflicting').map(x=>({domain:x.domain,status:x.status}));
    const recommendations=compared.compatiblePackages.map(p=>({recommendationId:`${p.domain}:${p.packageId}`,type:`${p.domain}-package`,domain:p.domain,packageId:p.packageId,name:p.name,reason:'Known package capacity meets known demand.',capacity:p.capacity,demand:p.demand,margin:p.margin,priceCents:p.priceCents,currency:p.currency,confidence:p.confidence,limitations:[...(p.limitations||[]),'Known values only','Confirmation required']}));
    return{technicalCapacityAnalysis:true,analysisVersion:config().analysisVersion||VERSION,profileId:root.appProfile?.profileId,catalogVersion:catalog()?.getCatalogDiagnostics()?.catalogVersion||'unknown',capacityRulesVersion:config().capacityRulesVersion||'0.0.0',analyzedAt:new Date().toISOString(),confidence:blockingReviews.length?'manual-review':missingData.length?'incomplete':Object.values(domains).some(x=>x.confidence==='profile-estimate')?'profile-estimate':'derived',...domains,...compared,missingData,warnings,blockingReviews,recommendations,unavailable:recommendations.length===0,unavailableMessage:'No compatible package available',reviewMessage:'Technical review required'};
  }
  function validateCapacityConfiguration(){
    const c=config(),errors=[];if(c.schemaVersion!==1)errors.push('Unsupported capacity schemaVersion.');if(c.profileId!==root.appProfile?.profileId)errors.push('Capacity profile mismatch.');if(!safeId(c.capacityRulesVersion))errors.push('Invalid capacity rules version.');const ids=new Set();for(const list of Object.values(c.packages||{})){if(!Array.isArray(list)||list.length>100){errors.push('Invalid package collection.');continue}for(const p of list){if(!safeId(p.packageId)||ids.has(p.packageId))errors.push('Invalid or duplicate package ID.');ids.add(p.packageId);if(p.capacity!=null&&numeric(p.capacity)===null)errors.push(`Invalid package capacity: ${p.packageId}`);if(/<script|javascript:|__proto__|constructor|prototype|\beval\b|\bFunction\b/i.test(JSON.stringify(p)))errors.push(`Unsafe package: ${p.packageId}`)}}return{ok:errors.length===0,errors,profileId:c.profileId,capacityRulesVersion:c.capacityRulesVersion}}
  function getCapacityDiagnostics(){return{...validateCapacityConfiguration(),analysisVersion:VERSION,confidence:CONFIDENCE,statuses:STATUSES,limits:{items:500,quantity:99,packagesPerDomain:100,number:1e9,depth:8}}}
  const api=Object.freeze({normalizeUnit,validateCapacityConfiguration,getEquipmentTechnicalMetadata,getTrailerTechnicalMetadata,analyzeElectricalCapacity,analyzeGasCapacity,analyzeVentilationCapacity,analyzeSpaceCapacity,analyzeWeightCapacity,analyzePlumbingCapacity,analyzeQuoteCapacity,compareAvailablePackages,previewCapacityRecommendations,applyCapacityRecommendation,decideCapacityRecommendation,removeCapacityPackage,decideHistoricalAnalysis,decidePackageRemoval,detectMetadataChanges,getCapacityDiagnostics});
  root.profileTechnicalCapacityService=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
