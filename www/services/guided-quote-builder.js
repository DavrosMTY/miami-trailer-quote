(function guidedQuoteBuilderModule(root) {
  'use strict';
  const STEPS=Object.freeze(['customer','trailer','equipment','pricing','review']);
  const LABELS=Object.freeze({customer:'Customer',trailer:'Trailer',equipment:'Equipment',pricing:'Pricing',review:'Review'});
  const clone=value=>JSON.parse(JSON.stringify(value??null)),now=()=>new Date().toISOString();
  const clean=(value,max=200)=>String(value??'').replace(/[\u0000-\u001f\u007f]/g,' ').trim().slice(0,max);
  const validId=value=>/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/.test(String(value||''));
  const normalizedEmail=value=>clean(value,254).toLowerCase();
  const normalizedPhone=value=>clean(value,40).replace(/\D/g,'');
  const money=value=>new Intl.NumberFormat(root.appProfile?.defaultLocale||'en-US',{style:'currency',currency:root.appProfile?.currency||'USD'}).format(Number(value)||0);
  let state=null,saveTimer=null,savePromise=null,searchTimer=null,equipmentSearchTimer=null,duplicateTimer=null,cancelled=false,initialized=false,adjustmentSubmitting=false,customerSearchToken=0,equipmentPreferences={favorites:[],recent:[]},templatePreferences={favorites:[],recent:[]},templatePreview=null;

  function blankCustomer(){
    return {customerId:null,mode:'new',snapshot:{id:null,firstName:'',lastName:'',businessName:'',phone:'',phoneNormalized:'',email:'',address:'',city:'',state:'',zipCode:'',preferredLanguage:'English',notes:''},validationStatus:{valid:false,errors:{}},updateScope:'snapshot',possibleDuplicates:[],selectedLabel:''};
  }
  function blankTrailer(){
    return {trailerId:null,snapshot:null,basePriceCents:0,recommendationContext:{businessConceptId:'',numberOfWorkers:0,recommendedTrailerIds:[]},selectedAt:null,catalogVersion:root.profileCatalogService.getCatalogDiagnostics().catalogVersion};
  }
  function blankEquipment(){
    return {items:[],selectedCategory:'all',searchQuery:'',subtotalCents:0,itemCount:0,catalogVersion:root.profileCatalogService.getCatalogDiagnostics().catalogVersion};
  }
  function blankPricing(){
    return {trailerBaseCents:0,equipmentSubtotalCents:0,featuresSubtotalCents:0,servicesSubtotalCents:0,feesCents:0,deliveryCents:0,discountCents:0,taxCents:0,subtotalCents:0,calculatedTotalCents:0,adjustmentMode:'percentage',adjustmentValue:0,adjustmentCents:0,adjustmentReason:'',finalTotalCents:0,currency:root.appProfile.currency,calculationVersion:'quote-engine-v1',fees:[],discounts:[],taxes:null,delivery:[],services:[],features:[]};
  }
  function initialState(){
    const timestamp=now();
    return {quoteId:null,quoteNumber:null,status:'Draft',currentStep:'customer',completedSteps:[],customer:blankCustomer(),trailer:blankTrailer(),equipment:blankEquipment(),pricing:blankPricing(),template:null,notes:'',warnings:[],dirty:false,createdAt:timestamp,updatedAt:timestamp,schemaVersion:1,sourceProfileId:root.appProfile.profileId,saveStatus:'Saved'};
  }
  function customerSnapshot(){return state.customer.snapshot}
  function trailerSnapshot(){return state.trailer.snapshot}
  function validateCustomer(){
    const c=customerSnapshot(),errors={};
    if(!clean(c.firstName,120))errors.firstName='Customer Name is required.';
    if(c.firstName.length>120)errors.firstName='Customer Name is too long.';
    if(c.businessName.length>160)errors.businessName='Business Name is too long.';
    if(c.email&&(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c.email)||c.email.length>254))errors.email='Enter a valid email address.';
    const digits=normalizedPhone(c.phone);if(c.phone&&(digits.length<7||digits.length>15))errors.phone='Enter a valid phone number.';
    if(c.zipCode&&!/^\d{5}(?:-\d{4})?$/.test(c.zipCode))errors.zipCode='Enter a valid ZIP Code.';
    c.phoneNormalized=digits;state.customer.validationStatus={valid:Object.keys(errors).length===0,errors};return state.customer.validationStatus;
  }
  function safeStep(step){return STEPS.includes(step)?step:'customer'}
  function pricingConfig(){return {...root.appProfile.pricing}}
  function safeCents(value,label){
    if(!Number.isSafeInteger(value))throw new Error(`${label} is outside the supported monetary range.`);
    return value;
  }
  function adjustmentCents(calculated,mode,value){
    const config=pricingConfig(),numeric=Number(value);
    if(!config.allowCommercialAdjustment||!config.allowedAdjustmentModes.includes(mode))return 0;
    if(!Number.isFinite(numeric))throw new Error('Enter a valid commercial adjustment.');
    if(mode==='percentage'){
      if(Math.abs(numeric)>config.maximumAdjustmentPercent)throw new Error(`Percentage must be between -${config.maximumAdjustmentPercent}% and ${config.maximumAdjustmentPercent}%.`);
      return safeCents(Math.round(calculated*(numeric/100)),'Commercial adjustment');
    }
    const cents=safeCents(Math.round(numeric*100),'Commercial adjustment');
    return mode==='final-price'?safeCents(cents-calculated,'Commercial adjustment'):cents;
  }
  function calculate(){
    const price=state.trailer.trailerId?root.profilePricingService.getTrailerBasePrice(state.trailer.trailerId):null;
    const trailerBase=Math.max(0,Number(price?.decimal)||0);state.trailer.basePriceCents=Math.max(0,Number(price?.cents)||0);
    let equipmentSubtotalCents=0,itemCount=0;
    for(const item of state.equipment.items){if(!Number.isSafeInteger(item.subtotalCents)||item.subtotalCents<0)continue;equipmentSubtotalCents+=item.included?0:item.subtotalCents;itemCount+=item.quantity}
    if(!Number.isSafeInteger(equipmentSubtotalCents))throw new Error('Equipment subtotal exceeds the supported limit.');
    state.equipment.subtotalCents=equipmentSubtotalCents;state.equipment.itemCount=itemCount;
    const previous={...blankPricing(),...(state.pricing||{})};
    const input={basePrice:state.trailer.basePriceCents/100,equipment:state.equipment.items.map(x=>({active:true,quantity:x.included?0:x.quantity,unitPrice:x.unitPriceCents/100})),additionalFeatures:previous.features,labor:previous.services,delivery:previous.delivery,fees:previous.fees,discounts:previous.discounts,taxEnabled:previous.taxes?.enabled,taxRate:previous.taxes?.rate};
    const result=root.quoteCalculationEngine.calculateQuote(input,{currency:root.appProfile.currency,...root.businessRulesService.getQuoteRules()?.rules});
    const calculated=safeCents(Math.round(result.finalTotal*100),'Calculated total'),adjustment=adjustmentCents(calculated,previous.adjustmentMode,previous.adjustmentValue),final=safeCents(calculated+adjustment,'Final total');
    if(!pricingConfig().allowNegativeTotal&&final<0)throw new Error('Final total cannot be negative.');
    state.pricing={...previous,trailerBaseCents:state.trailer.basePriceCents,equipmentSubtotalCents,featuresSubtotalCents:Math.round(result.additionalFeaturesSubtotal*100),servicesSubtotalCents:Math.round(result.laborSubtotal*100),feesCents:Math.round(result.feesSubtotal*100),deliveryCents:Math.round(result.deliverySubtotal*100),discountCents:Math.round(result.discountTotal*100),taxCents:Math.round(result.taxTotal*100),subtotalCents:Math.round(result.grossSubtotal*100),calculatedTotalCents:calculated,adjustmentCents:adjustment,finalTotalCents:final,currency:result.currency||root.appProfile.currency};
  }
  function validateStep(step){
    if(step==='customer')return validateCustomer().valid;
    if(step==='trailer')return Boolean(state.trailer.trailerId&&root.profileCatalogService.getTrailerById(state.trailer.trailerId));
    return true;
  }
  function metadata(){return {builderMode:'guided',guidedBuilderVersion:'1.2',lastCompletedStep:state.completedSteps.at(-1)||null,currentStep:state.currentStep,sourceProfileId:state.sourceProfileId,commercialAdjustment:{mode:state.pricing.adjustmentMode,value:state.pricing.adjustmentValue,cents:state.pricing.adjustmentCents,reason:state.pricing.adjustmentReason},pricingRulesVersion:root.profileCatalogService.getCatalogDiagnostics().businessRulesVersion||'1.0.0',guidedState:clone(state)}}
  function toQuote(){
    calculate();const c=customerSnapshot(),t=trailerSnapshot();
    return {id:state.quoteId||undefined,quoteNumber:state.quoteNumber||undefined,status:'Draft',createdAt:state.createdAt,customer:{...c,id:state.customer.customerId||c.id||undefined},customerId:state.customer.customerId||undefined,trailerConfiguration:t?{id:state.trailer.trailerId,catalogItemId:state.trailer.trailerId,title:t.name,trailerSize:t.length,length:t.length,width:t.width,basePrice:state.pricing.trailerBaseCents/100,basePriceCents:state.trailer.basePriceCents,description:t.description,catalogVersion:state.trailer.catalogVersion,sourceProfileId:state.sourceProfileId,snapshot:clone(t)}:{},equipment:state.equipment.items.map((x,i)=>({id:x.equipmentId,sku:x.sku,description:x.snapshot.description,name:x.name,category:x.categoryId,quantity:x.quantity,unitPrice:x.unitPriceCents/100,subtotal:x.subtotalCents/100,catalogItemId:x.equipmentId,sortOrder:i+100,source:'profile-catalog',snapshot:clone(x.snapshot),included:x.included,catalogVersion:state.equipment.catalogVersion,sourceProfileId:state.sourceProfileId})),additionalFeatures:clone(state.pricing.features),labor:clone(state.pricing.services),delivery:clone(state.pricing.delivery),fees:clone(state.pricing.fees),discounts:clone(state.pricing.discounts),businessConcept:{id:state.trailer.recommendationContext.businessConceptId},calculationBreakdown:{trailerBase:state.pricing.trailerBaseCents/100,equipmentSubtotal:state.pricing.equipmentSubtotalCents/100,additionalFeaturesSubtotal:state.pricing.featuresSubtotalCents/100,laborSubtotal:state.pricing.servicesSubtotalCents/100,deliverySubtotal:state.pricing.deliveryCents/100,feesSubtotal:state.pricing.feesCents/100,discountTotal:state.pricing.discountCents/100,taxTotal:state.pricing.taxCents/100,grossSubtotal:state.pricing.subtotalCents/100,calculatedTotal:state.pricing.calculatedTotalCents/100,commercialAdjustment:state.pricing.adjustmentCents/100,finalTotal:state.pricing.finalTotalCents/100,currency:state.pricing.currency,calculationVersion:state.pricing.calculationVersion},finalTotal:state.pricing.finalTotalCents/100,notes:state.notes,metadata:metadata()};
  }
  function fromQuote(quote){
    if(quote?.metadata?.sourceProfileId!==root.appProfile.profileId)throw new Error('Quote belongs to another profile.');
    const saved=quote?.metadata?.guidedState;if(!saved)throw new Error('Guided draft metadata is unavailable.');
    state={...initialState(),...clone(saved),quoteId:quote.id,quoteNumber:quote.quoteNumber,currentStep:safeStep(saved.currentStep),sourceProfileId:root.appProfile.profileId,saveStatus:'Saved',dirty:false};
    state.customer={...blankCustomer(),...state.customer,snapshot:{...blankCustomer().snapshot,...(quote.customer||{}),...(state.customer?.snapshot||{})}};
    state.customer.customerId=state.customer.customerId||quote.customerId||quote.customer?.id||null;state.customer.snapshot.id=state.customer.customerId;
    state.trailer={...blankTrailer(),...state.trailer};state.equipment=Array.isArray(state.equipment)?{...blankEquipment(),items:state.equipment.map(legacyEquipmentItem)}:{...blankEquipment(),...state.equipment,items:Array.isArray(state.equipment?.items)?state.equipment.items:[]};state.pricing={...blankPricing(),...(state.pricing||{})};calculate();return state;
  }
  function markDirty(){
    if(cancelled)return;state.dirty=true;state.updatedAt=now();state.saveStatus='Saving';renderStatus();renderSummary();
    if(root.appProfile.quoteBuilder.autoSaveDraft){clearTimeout(saveTimer);saveTimer=setTimeout(()=>saveGuidedDraft(),root.appProfile.quoteBuilder.autoSaveDelayMs)}
  }
  async function saveGuidedDraft(){
    if(cancelled||!state)return {ok:false,error:'Draft was cancelled.'};clearTimeout(saveTimer);if(savePromise)return savePromise;
    state.saveStatus='Saving';renderStatus();
    const customerWrite=state.customer.mode==='existing'&&state.customer.updateScope==='snapshot'?'snapshot-only':'upsert';
    savePromise=root.quoteService.save(toQuote(),{mode:'Draft',customerWrite}).then(result=>{
      if(!result?.ok)throw new Error(result?.error||'Unable to save draft.');
      const quote=result.quote||result.record;state.quoteId=quote?.id||state.quoteId;state.quoteNumber=quote?.quoteNumber||state.quoteNumber;
      const savedCustomer=quote?.customer;if(savedCustomer?.id){state.customer.customerId=savedCustomer.id;state.customer.snapshot.id=savedCustomer.id}
      state.dirty=false;state.updatedAt=quote?.updatedAt||now();state.saveStatus='Saved';render();return {ok:true,quote};
    }).catch(error=>{state.saveStatus='Error';state.warnings=[...new Set([...state.warnings,clean(error.message,300)])];render();return {ok:false,error:error.message}}).finally(()=>{savePromise=null});
    return savePromise;
  }
  async function createGuidedQuote(){cancelled=false;state=initialState();templatePreview=null;render();open();el('guidedStartOptions').hidden=false;el('guidedQuoteWorkspace').hidden=true;await renderRecentCustomers();renderTemplates();return state}
  function startFromScratch(){el('guidedStartOptions').hidden=true;el('guidedQuoteWorkspace').hidden=false;markDirty();render();return state}
  function templateSettingsKey(){return `guided-template-preferences:${root.appProfile.profileId}`}
  async function loadTemplatePreferences(){const saved=await root.activePersistenceProvider.getProvider()?.settings?.getSetting(templateSettingsKey());const valid=id=>Boolean(root.profileTemplateService.getTemplateById(id));templatePreferences={favorites:[...new Set((saved?.favorites||[]).filter(valid))],recent:[...new Set((saved?.recent||[]).filter(valid))].slice(0,10)}}
  async function saveTemplatePreferences(){return root.activePersistenceProvider.getProvider()?.settings?.setSetting(templateSettingsKey(),clone(templatePreferences))}
  function toggleTemplateFavorite(id){if(!root.profileTemplateService.getTemplateById(id))return;templatePreferences.favorites=templatePreferences.favorites.includes(id)?templatePreferences.favorites.filter(x=>x!==id):[...templatePreferences.favorites,id];saveTemplatePreferences();renderTemplates()}
  function renderTemplates(){
    const box=el('guidedTemplateCards');if(!box)return;const query=el('guidedTemplateSearch')?.value||'',filter=el('guidedTemplateFilter')?.value||'active';let rows=root.profileTemplateService.listTemplates({query,status:filter==='all'?'all':'active'});
    if(filter==='favorites')rows=rows.filter(x=>templatePreferences.favorites.includes(x.templateId));if(filter==='recent')rows=templatePreferences.recent.map(id=>rows.find(x=>x.templateId===id)).filter(Boolean);
    box.replaceChildren(...rows.map(t=>{const p=root.profileTemplateService.previewTemplate(t.templateId,state),card=document.createElement('article');card.className='guided-template-card';const h=document.createElement('h3');h.textContent=t.name;const d=document.createElement('p');d.textContent=t.shortDescription;const meta=document.createElement('p');meta.textContent=`${t.businessConcept} · ${p.trailer?.name||'Trailer to be selected'} · ${t.equipmentItems.length} equipment items · Estimated price ${money(p.estimatedPrice)} · ${(t.tags||[]).join(', ')}`;const preview=document.createElement('button');preview.type='button';preview.dataset.templatePreview=t.templateId;preview.textContent='Preview';const fav=document.createElement('button');fav.type='button';fav.dataset.templateFavorite=t.templateId;fav.textContent=templatePreferences.favorites.includes(t.templateId)?'★ Favorite':'☆ Favorite';card.append(h,d,meta,preview,fav);return card}));el('guidedTemplateEmpty').hidden=rows.length>0;
  }
  function showTemplatePreview(id){templatePreview=root.profileTemplateService.previewTemplate(id,state);const p=templatePreview;el('guidedTemplatePreviewTitle').textContent=p.template.name;el('guidedTemplatePreviewBody').textContent=`Recommended trailer: ${p.trailer?.name||'None'} · Equipment: ${p.equipmentItems.map(x=>`${x.name} × ${x.quantity}`).join(', ')} · Features: ${p.additionalFeatures.map(x=>x.name).join(', ')||'None'} · Estimated price: ${money(p.estimatedPrice)} · Warnings: ${p.warnings.join(' ')||'None'} · Editable: ${p.editableFields.join(', ')}`;el('guidedTemplatePreview').hidden=false}
  function applySelectedTemplate(mode='merge'){if(!templatePreview)return false;const id=templatePreview.template.templateId;state=root.profileTemplateService.applyTemplate(id,state,{mode,replaceTrailer:mode==='replace'});templatePreferences.recent=[id,...templatePreferences.recent.filter(x=>x!==id)].slice(0,10);saveTemplatePreferences();templatePreview=null;el('guidedTemplatePreview').hidden=true;el('guidedStartOptions').hidden=true;el('guidedQuoteWorkspace').hidden=false;calculate();markDirty();render();return true}
  function changeTemplate(id,mode){if(!['replace','merge','cancel'].includes(mode))throw new Error('Invalid template change mode.');if(mode==='cancel')return false;templatePreview=root.profileTemplateService.previewTemplate(id,state);return applySelectedTemplate(mode)}
  function removeAppliedTemplate(mode){if(mode==='cancel')return false;if(!['keep','remove-unchanged'].includes(mode))throw new Error('Invalid template removal mode.');state=root.profileTemplateService.removeTemplate(state,{mode});calculate();markDirty();render();return true}
  async function loadGuidedQuote(id){if(!validId(id))throw new Error('Invalid quote ID.');const quote=await root.quoteService.getById(String(id));if(!quote)throw new Error('Quote not found.');fromQuote(quote);render();return state}
  async function resumeGuidedDraft(id){cancelled=false;await loadGuidedQuote(id);open();await renderRecentCustomers();return state}
  function updateGuidedQuoteSection(section,value){if(!['customer','trailer','equipment','pricing','notes'].includes(section))throw new Error('Invalid guided quote section.');state[section]=clone(value);calculate();markDirty();render()}
  function goToGuidedStep(step){
    const target=safeStep(step),currentIndex=STEPS.indexOf(state.currentStep),targetIndex=STEPS.indexOf(target);
    if(targetIndex>currentIndex&&!validateStep(state.currentStep)){state.warnings=[state.currentStep==='customer'?(Object.values(state.customer.validationStatus.errors)[0]||'Customer information needs attention.'):'Select a trailer before continuing.'];render();return false}
    if(targetIndex>currentIndex&&!state.completedSteps.includes(state.currentStep))state.completedSteps.push(state.currentStep);
    state.currentStep=target;state.warnings=[];markDirty();render();return true;
  }
  async function cancelGuidedQuote(){clearTimeout(saveTimer);if(state?.quoteId&&state.dirty)await saveGuidedDraft();cancelled=true;close();root.navigateApp('quotes');return {ok:true}}
  function commercialWarnings(){
    const warnings=[],config=pricingConfig(),c=customerSnapshot();
    if(!clean(c.email))warnings.push('Customer email missing.');
    if(!state.equipment.items.length)warnings.push('No equipment selected.');
    if(state.equipment.items.some(x=>root.profileCatalogService.getEquipmentById(x.equipmentId)?.active===false||!root.profileCatalogService.getEquipmentById(x.equipmentId)))warnings.push('Inactive equipment retained from snapshot.');
    if(state.pricing.adjustmentCents)warnings.push('Final price differs from calculated total.');
    if(state.pricing.calculatedTotalCents&&Math.abs(state.pricing.adjustmentCents/state.pricing.calculatedTotalCents*100)>config.warningAdjustmentPercent)warnings.push('Adjustment exceeds configured threshold.');
    if(root.businessRulesService.getTerms().some(x=>x.provisional)||root.appProfile.commercial?.terms?.provisional)warnings.push('Quote contains provisional terms.');
    if(state.status==='Draft')warnings.push('Quote is still Draft.');
    return warnings;
  }
  function blockingWarnings(){
    const warnings=[];if(!validateCustomer().valid)warnings.push('Customer information is incomplete.');if(!state.trailer.trailerId||!state.trailer.snapshot)warnings.push('Trailer is required.');if(!pricingConfig().equipmentOptional&&!state.equipment.items.length)warnings.push('Equipment is required.');if(!Number.isSafeInteger(state.pricing.finalTotalCents)||state.pricing.finalTotalCents<0)warnings.push('Final total is invalid.');if(pricingConfig().requireAdjustmentReason&&state.pricing.adjustmentCents&&!clean(state.pricing.adjustmentReason,500))warnings.push('Adjustment reason is required.');if(state.sourceProfileId!==root.appProfile.profileId)warnings.push('Quote profile is invalid.');return warnings;
  }
  function getGuidedQuoteSummary(){calculate();const c=customerSnapshot(),warnings=[...new Set([...state.warnings,...commercialWarnings(),...blockingWarnings()])];return {customer:clean(c.firstName)||'Not selected',businessName:clean(c.businessName)||'—',trailer:trailerSnapshot()?.name||'Not selected',basePrice:state.pricing.trailerBaseCents/100,currentStep:LABELS[state.currentStep],itemCount:state.equipment.itemCount,equipmentSubtotal:state.equipment.subtotalCents/100,subtotal:state.pricing.subtotalCents/100,adjustment:state.pricing.adjustmentCents/100,total:state.pricing.finalTotalCents/100,draftStatus:state.saveStatus,warningCount:warnings.length,warnings}}
  function el(id){return document.getElementById(id)}function open(){el('guidedQuoteBuilder')?.classList.add('is-open')}function close(){el('guidedQuoteBuilder')?.classList.remove('is-open')}function renderStatus(){if(el('guidedSaveStatus'))el('guidedSaveStatus').textContent=state?.saveStatus||''}
  function renderSummary(){if(!state)return;const s=getGuidedQuoteSummary(),pairs={guidedSummaryCustomer:s.customer,guidedSummaryBusiness:s.businessName,guidedSummaryTrailer:s.trailer,guidedSummaryBase:money(s.basePrice),guidedSummaryEquipmentCount:String(s.itemCount),guidedSummaryEquipmentSubtotal:money(s.equipmentSubtotal),guidedSummarySubtotal:money(s.subtotal),guidedSummaryAdjustment:money(s.adjustment),guidedSummaryTotal:money(s.total),guidedSummaryStep:s.currentStep,guidedSummaryStatus:s.draftStatus,guidedSummaryWarnings:String(s.warningCount)};Object.entries(pairs).forEach(([id,value])=>{if(el(id))el(id).textContent=value})}
  function customerLabel(c){return [c.displayName||[c.firstName,c.lastName].filter(Boolean).join(' '),c.businessName,c.phone,c.email].filter(Boolean).join(' · ')}
  function customerResultButton(c){
    const b=document.createElement('button');b.type='button';b.className=`guided-customer-result${state.customer.customerId===c.id?' selected':''}`;b.dataset.customerId=c.id;b.textContent=customerLabel(c);return b;
  }
  async function renderRecentCustomers(){
    const box=el('guidedRecentCustomers');if(!box)return;const token=++customerSearchToken;
    const rows=(await root.customerService.list({})).sort((a,b)=>String(b.lastQuoteDate||b.updatedAt||'').localeCompare(String(a.lastQuoteDate||a.updatedAt||''))).slice(0,5);
    if(token!==customerSearchToken)return;box.replaceChildren(...rows.map(customerResultButton));el('guidedRecentEmpty').hidden=rows.length>0;
  }
  async function searchCustomers(query){
    const box=el('guidedCustomerResults'),q=clean(query,120);if(q.length<2){box.replaceChildren();return}
    const token=++customerSearchToken,rows=(await root.customerService.list({query:q})).slice(0,20);if(token!==customerSearchToken)return;box.replaceChildren(...rows.map(customerResultButton));el('guidedSearchEmpty').hidden=rows.length>0;
  }
  function similar(a,b){const x=clean(a).toLowerCase().replace(/\s+/g,' '),y=clean(b).toLowerCase().replace(/\s+/g,' ');return x&&y&&(x===y||x.includes(y)||y.includes(x))}
  async function detectDuplicates(){
    if(state.customer.mode!=='new')return;const c=customerSnapshot(),email=normalizedEmail(c.email),phone=normalizedPhone(c.phone),rows=await root.customerService.list({});
    state.customer.possibleDuplicates=rows.filter(x=>(email&&normalizedEmail(x.email)===email)||(phone&&normalizedPhone(x.phone)===phone)||(similar(x.firstName,c.firstName)&&(!c.businessName||similar(x.businessName,c.businessName)))).slice(0,5).map(x=>({id:x.id,label:customerLabel(x)}));
    renderDuplicates();renderSummary();
  }
  function renderDuplicates(){const panel=el('guidedDuplicateWarning'),box=el('guidedDuplicateResults');if(!panel||!box)return;panel.hidden=!state.customer.possibleDuplicates.length;box.replaceChildren(...state.customer.possibleDuplicates.map(x=>{const b=document.createElement('button');b.type='button';b.className='button button--outline';b.dataset.customerId=x.id;b.textContent=`Use ${x.label}`;return b}))}
  async function selectCustomer(id){
    if(!validId(id))throw new Error('Invalid customer ID.');const customer=await root.customerService.getById(id);if(!customer)throw new Error('Customer not found.');
    state.customer={...blankCustomer(),customerId:customer.id,mode:'existing',snapshot:{...blankCustomer().snapshot,...clone(customer),id:customer.id,phoneNormalized:normalizedPhone(customer.phone)},validationStatus:{valid:true,errors:{}},updateScope:'snapshot',selectedLabel:customerLabel(customer)};markDirty();render();
  }
  function setCustomerMode(mode){if(!['existing','new'].includes(mode))return;state.customer=mode==='new'?blankCustomer():{...blankCustomer(),mode:'existing'};markDirty();render()}
  function workerRange(item){const raw=String(item.recommendedWorkerCapacity||item.specifications?.recommendedWorkerCapacity||'');const nums=raw.match(/\d+/g)?.map(Number)||[];return {min:nums[0]||0,max:raw.includes('+')?99:(nums[1]||nums[0]||0)}}
  function updateRecommendation(){
    const ctx=state.trailer.recommendationContext,concept=root.profileCatalogService.getServiceById?.(ctx.businessConceptId),workers=Math.max(0,Math.min(50,Number(ctx.numberOfWorkers)||0));
    let ids=concept?.recommendedTrailerSizeIds?.filter(id=>root.profileCatalogService.getTrailerById(id))||[];
    if(workers)ids=ids.filter(id=>{const range=workerRange(root.profileCatalogService.getTrailerById(id));return !range.min||(workers>=range.min&&workers<=range.max)});
    ctx.recommendedTrailerIds=ids;renderTrailerCards();renderRecommendation();markDirty();
  }
  function selectTrailer(id){
    if(!validId(id))throw new Error('Invalid trailer ID.');const item=root.profileCatalogService.getTrailerById(id);if(!item||item.active===false)throw new Error('Trailer is unavailable.');
    const price=root.profilePricingService.getTrailerBasePrice(id);if(!price||!Number.isSafeInteger(price.cents)||price.cents<0)throw new Error('Trailer price is unavailable.');
    if(state.trailer.trailerId&&state.trailer.trailerId!==id&&state.equipment.items.length)state.warnings=['Trailer changed. Existing equipment was preserved; review compatibility before continuing.'];
    state.trailer={...state.trailer,trailerId:id,snapshot:clone(item),basePriceCents:price.cents,selectedAt:now(),catalogVersion:root.profileCatalogService.getCatalogDiagnostics().catalogVersion};calculate();markDirty();render();
  }
  function renderRecommendation(){const ids=state.trailer.recommendationContext.recommendedTrailerIds,panel=el('guidedRecommendation');panel.hidden=!ids.length;el('guidedRecommendationText').textContent=ids.length?`Recommended for your project: ${ids.map(id=>root.profileCatalogService.getTrailerById(id)?.name).filter(Boolean).join(', ')}`:''}
  function renderTrailerCards(){
    const box=el('guidedTrailerCards');if(!box)return;const recommended=new Set(state.trailer.recommendationContext.recommendedTrailerIds);
    box.replaceChildren(...root.profileCatalogService.listTrailers({activeOnly:true}).map(item=>{const price=root.profilePricingService.getTrailerBasePrice(item.id);const b=document.createElement('button');b.type='button';b.className=`guided-card${state.trailer.trailerId===item.id?' selected':''}${recommended.has(item.id)?' recommended':''}`;b.dataset.trailerId=item.id;const tags=(item.tags||[]).join(', ')||'Food trailer';b.textContent=`${recommended.has(item.id)?'Recommended · ':''}${item.name} · ${item.length||item.lengthFt||''} ft · ${money(price?.decimal)} · ${item.description||''} · ${tags} · Available`;return b}));
    const selected=trailerSnapshot(),details=el('guidedTrailerDetails');details.hidden=!selected;if(selected){el('guidedTrailerDetailsText').textContent=`${selected.name} · ${selected.length||selected.lengthFt} × ${selected.width||selected.widthFt} ft · ${money(state.pricing.trailerBaseCents/100)} · Capacity ${selected.recommendedWorkerCapacity||selected.specifications?.recommendedWorkerCapacity||'Not specified'}`;el('guidedTrailerSecondary').textContent=[selected.description,...(selected.tags||[]),selected.metadata?.notes].filter(Boolean).join(' · ')}
  }
  function legacyEquipmentItem(item){
    const catalog=root.profileCatalogService.getEquipmentById(item.id||item.equipmentId)||item,price=root.profilePricingService.getEquipmentPrice(catalog.id);
    const quantity=Math.max(1,Math.min(99,Number(item.quantity)||1)),unitPriceCents=price?.cents??Math.round(Number(item.unitPrice||0)*100);
    return {equipmentId:catalog.id,sku:catalog.sku||null,name:catalog.name||item.name||item.description||'',categoryId:catalog.categoryId||item.categoryId||null,quantity,unitPriceCents,subtotalCents:unitPriceCents*quantity,snapshot:clone(catalog),included:Boolean(item.included),addedAt:item.addedAt||now(),origin:item.origin||'user-added',userModified:Boolean(item.userModified)};
  }
  function equipmentSettingsKey(){return `guided-equipment-preferences:${root.appProfile.profileId}`}
  async function loadEquipmentPreferences(){
    const saved=await root.activePersistenceProvider.getProvider()?.settings?.getSetting(equipmentSettingsKey());
    const valid=id=>validId(id)&&Boolean(root.profileCatalogService.getEquipmentById(id));
    equipmentPreferences={favorites:[...new Set((saved?.favorites||[]).filter(valid))],recent:[...new Set((saved?.recent||[]).filter(valid))].slice(0,10)};
  }
  async function saveEquipmentPreferences(){return root.activePersistenceProvider.getProvider()?.settings?.setSetting(equipmentSettingsKey(),clone(equipmentPreferences))}
  function validEquipmentCatalog(){
    const categories=new Set(root.profileCatalogService.listEquipmentCategories().map(x=>x.id));
    return root.profileCatalogService.listEquipment({activeOnly:true}).filter(item=>categories.has(item.categoryId)).filter(item=>{const p=root.profilePricingService.getEquipmentPrice(item.id);return p&&p.currency===root.appProfile.currency&&Number.isSafeInteger(p.cents)&&p.cents>=0});
  }
  function equipmentItem(id){return state.equipment.items.find(x=>x.equipmentId===id)}
  function recalculateEquipmentItem(item,quantity){
    const max=Math.min(99,Math.max(1,Number(item.snapshot.maxQty)||99)),q=Math.max(1,Math.min(max,Math.trunc(Number(quantity)||1)));
    if(!Number.isSafeInteger(item.unitPriceCents)||item.unitPriceCents<0||!Number.isSafeInteger(item.unitPriceCents*q))throw new Error('Invalid equipment price or quantity.');
    item.quantity=q;item.subtotalCents=item.unitPriceCents*q;if(item.origin==='template-provided'){item.userModified=true;if(state?.template&&!state.template.modifiedItemIds.includes(item.equipmentId))state.template.modifiedItemIds.push(item.equipmentId)}
  }
  function addEquipment(id){
    if(!validId(id))throw new Error('Invalid equipment ID.');const catalog=root.profileCatalogService.getEquipmentById(id),allowed=validEquipmentCatalog().some(x=>x.id===id);if(!catalog||!allowed)throw new Error('Equipment is unavailable or has no valid price.');
    const existing=equipmentItem(id);if(existing)recalculateEquipmentItem(existing,existing.quantity+1);else{const p=root.profilePricingService.getEquipmentPrice(id),item={equipmentId:id,sku:catalog.sku||null,name:catalog.name,categoryId:catalog.categoryId,quantity:1,unitPriceCents:p.cents,subtotalCents:p.cents,snapshot:clone(catalog),included:false,addedAt:now(),origin:'user-added',userModified:false};state.equipment.items.push(item)}
    equipmentPreferences.recent=[id,...equipmentPreferences.recent.filter(x=>x!==id)].slice(0,10);saveEquipmentPreferences();calculate();markDirty();render();
  }
  function removeEquipment(id){const item=equipmentItem(id);if(!item)return;if(item.included){state.warnings=['Included equipment requires an explicit profile-supported removal action.'];render();return}if(item.origin==='template-provided'&&state.template&&!state.template.removedItemIds.includes(id))state.template.removedItemIds.push(id);state.equipment.items=state.equipment.items.filter(x=>x.equipmentId!==id);calculate();markDirty();render()}
  function changeEquipmentQuantity(id,value){const item=equipmentItem(id);if(!item)return;try{recalculateEquipmentItem(item,value);calculate();markDirty();render()}catch(error){state.warnings=[error.message];render()}}
  function toggleFavorite(id){if(!validId(id)||!root.profileCatalogService.getEquipmentById(id))return;equipmentPreferences.favorites=equipmentPreferences.favorites.includes(id)?equipmentPreferences.favorites.filter(x=>x!==id):[...equipmentPreferences.favorites,id];saveEquipmentPreferences();renderEquipment()}
  function equipmentMatches(item,query){const category=root.profileCatalogService.listEquipmentCategories().find(x=>x.id===item.categoryId)?.name||'';return [item.name,item.sku,item.description,category,...(item.tags||[])].join(' ').toLowerCase().includes(query.toLowerCase())}
  function filteredEquipment(){
    const items=validEquipmentCatalog(),category=state.equipment.selectedCategory,query=clean(state.equipment.searchQuery,120);
    let rows=category==='favorites'?items.filter(x=>equipmentPreferences.favorites.includes(x.id)):category==='recent'?equipmentPreferences.recent.map(id=>items.find(x=>x.id===id)).filter(Boolean):category==='all'?items:items.filter(x=>x.categoryId===category);
    if(query)rows=rows.filter(x=>equipmentMatches(x,query));return rows.slice(0,50);
  }
  function renderEquipment(){
    const categories=el('guidedEquipmentCategories'),all=validEquipmentCatalog(),defs=[{id:'all',name:'All Equipment'},{id:'favorites',name:'Favorites'},{id:'recent',name:'Recent'},...root.profileCatalogService.listEquipmentCategories().filter(c=>all.some(x=>x.categoryId===c.id))];
    categories.replaceChildren(...defs.map(c=>{const b=document.createElement('button');b.type='button';b.className=`guided-equipment-category${state.equipment.selectedCategory===c.id?' selected':''}`;b.dataset.equipmentCategory=c.id;const count=c.id==='all'?all.length:c.id==='favorites'?equipmentPreferences.favorites.length:c.id==='recent'?equipmentPreferences.recent.length:all.filter(x=>x.categoryId===c.id).length;b.textContent=`${c.name} (${count})`;return b}));
    const box=el('guidedEquipmentList'),rows=filteredEquipment();box.replaceChildren(...rows.map(item=>{const price=root.profilePricingService.getEquipmentPrice(item.id),selected=equipmentItem(item.id),card=document.createElement('article');card.className=`guided-equipment-card${selected?' selected':''}`;const title=document.createElement('h3');title.textContent=item.name;const meta=document.createElement('p');meta.textContent=`${item.sku||'No SKU'} · ${root.profileCatalogService.listEquipmentCategories().find(x=>x.id===item.categoryId)?.name||''} · ${money(price.decimal)}`;const desc=document.createElement('p');desc.textContent=clean(item.description,160);const actions=document.createElement('div');actions.className='guided-equipment-actions';const add=document.createElement('button');add.type='button';add.dataset.equipmentAction=selected?'remove':'add';add.dataset.equipmentId=item.id;add.textContent=selected?'Remove':'Add';const fav=document.createElement('button');fav.type='button';fav.dataset.equipmentAction='favorite';fav.dataset.equipmentId=item.id;fav.textContent=equipmentPreferences.favorites.includes(item.id)?'★ Favorite':'☆ Favorite';const details=document.createElement('button');details.type='button';details.dataset.equipmentAction='details';details.dataset.equipmentId=item.id;details.textContent='View details';actions.append(add,fav,details);card.append(title,meta,desc,actions);if(selected){const q=document.createElement('input');q.type='number';q.min='1';q.max=String(Math.min(99,item.maxQty||99));q.value=String(selected.quantity);q.dataset.equipmentQuantity=item.id;card.append(q)}const technical=document.createElement('p');technical.hidden=true;technical.dataset.equipmentDetails=item.id;technical.textContent=`Dimensions ${JSON.stringify(item.dimensions||{})} · Power ${item.powerType||'not specified'} · Ventilation ${item.ventilationRequired?'required':'not required'} · Fire suppression ${item.fireSuppressionRequired?'required':'not required'}`;card.append(technical);return card}));
    el('guidedEquipmentEmpty').hidden=rows.length>0;
    const selectedBox=el('guidedSelectedEquipment');selectedBox.replaceChildren(...state.equipment.items.map(item=>{const row=document.createElement('div');row.className='guided-selected-equipment-row';const text=document.createElement('span');text.textContent=`${item.included?'Included · ':''}${item.name} · ${item.quantity} × ${money(item.unitPriceCents/100)} = ${money((item.included?0:item.subtotalCents)/100)}`;const minus=document.createElement('button');minus.type='button';minus.dataset.equipmentAction='decrease';minus.dataset.equipmentId=item.equipmentId;minus.textContent='−';const plus=document.createElement('button');plus.type='button';plus.dataset.equipmentAction='increase';plus.dataset.equipmentId=item.equipmentId;plus.textContent='+';const remove=document.createElement('button');remove.type='button';remove.dataset.equipmentAction='remove';remove.dataset.equipmentId=item.equipmentId;remove.textContent='Remove';row.append(text,minus,plus,remove);return row}));el('guidedSelectedEquipmentEmpty').hidden=state.equipment.items.length>0;el('guidedEquipmentSubtotal').textContent=money(state.equipment.subtotalCents/100);
  }
  function pricingRow(label,cents){
    const row=document.createElement('div'),name=document.createElement('span'),value=document.createElement('strong');row.className='guided-pricing-row';name.textContent=label;value.textContent=money(cents/100);row.append(name,value);return row;
  }
  function renderPricing(){
    const p=state.pricing,box=el('guidedPricingBreakdown');if(!box)return;
    box.replaceChildren(pricingRow('Trailer base price',p.trailerBaseCents),pricingRow('Equipment subtotal',p.equipmentSubtotalCents),pricingRow('Additional features',p.featuresSubtotalCents),pricingRow('Services',p.servicesSubtotalCents),pricingRow('Fees',p.feesCents),pricingRow('Delivery',p.deliveryCents),pricingRow('Discounts',-p.discountCents),pricingRow('Taxes',p.taxCents),pricingRow('Subtotal',p.subtotalCents),pricingRow('Calculated total',p.calculatedTotalCents),pricingRow('Commercial adjustment',p.adjustmentCents),pricingRow('Final total',p.finalTotalCents));
    const config=pricingConfig(),mode=el('guidedAdjustmentMode');mode.replaceChildren(...config.allowedAdjustmentModes.map(id=>{const option=document.createElement('option');option.value=id;option.textContent=id==='percentage'?'Percentage':id==='fixed'?'Fixed Amount':'Final Price';return option}));mode.value=config.allowedAdjustmentModes.includes(p.adjustmentMode)?p.adjustmentMode:config.allowedAdjustmentModes[0];
    el('guidedAdjustmentControls').hidden=!config.allowCommercialAdjustment;el('guidedAdvancedPricing').hidden=!config.showAdvancedPricing;
    if(document.activeElement!==el('guidedAdjustmentValue'))el('guidedAdjustmentValue').value=String(p.adjustmentValue||'');
    if(document.activeElement!==el('guidedAdjustmentReason'))el('guidedAdjustmentReason').value=p.adjustmentReason||'';
    el('guidedAdjustmentError').textContent='';el('guidedFinalTotal').textContent=money(p.finalTotalCents/100);
  }
  function reviewSection(title,lines){
    const section=document.createElement('section'),heading=document.createElement('h3');heading.textContent=title;section.className='guided-review-section';section.append(heading,...lines.map(text=>{const p=document.createElement('p');p.textContent=text;return p}));return section;
  }
  function renderReview(){
    const box=el('guidedReviewSections');if(!box)return;const c=customerSnapshot(),t=trailerSnapshot(),p=state.pricing,warnings=[...new Set([...commercialWarnings(),...blockingWarnings()])];
    const templateLines=state.template?[`Template used: ${state.template.templateName}`,`Template version: ${state.template.templateVersion}`,state.template.modifiedItemIds.length||state.template.removedItemIds.length?'Configuration modified':'Configuration unchanged']:['Started from scratch'];
    const equipment=state.equipment.items.length?state.equipment.items.map(x=>`${x.name}: ${x.quantity} × ${money(x.unitPriceCents/100)} = ${money((x.included?0:x.subtotalCents)/100)}`):['No equipment selected.'];
    box.replaceChildren(reviewSection('Customer',[[c.firstName,c.lastName].filter(Boolean).join(' ')||'Not selected',c.businessName,c.phone,c.email].filter(Boolean)),reviewSection('Trailer',t?[t.name,`${t.length||t.lengthFt||'—'} ft`,money(p.trailerBaseCents/100)]:['Not selected']),reviewSection('Equipment',equipment),reviewSection('Pricing',[`Subtotal: ${money(p.subtotalCents/100)}`,`Fees: ${money(p.feesCents/100)}`,`Discounts: ${money(-p.discountCents/100)}`,`Taxes: ${money(p.taxCents/100)}`,`Adjustment: ${money(p.adjustmentCents/100)}`,`Final total: ${money(p.finalTotalCents/100)}`]),reviewSection('Notes',[state.notes||'No project notes.',p.adjustmentReason||'No commercial adjustment reason.']),reviewSection('Warnings',warnings.length?warnings:['No warnings.']));
    box.prepend(reviewSection('Template',templateLines));el('guidedMarkReady').disabled=blockingWarnings().length>0;
  }
  function applyCommercialAdjustment(){
    if(adjustmentSubmitting)return false;adjustmentSubmitting=true;
    try{
      const mode=el('guidedAdjustmentMode').value,raw=clean(el('guidedAdjustmentValue').value,40),reason=clean(el('guidedAdjustmentReason').value,500),pattern=mode==='percentage'?/^[+-]?\d+(?:\.\d{1,4})?$/:/^[+-]?\d+(?:\.\d{1,2})?$/;
      if(!pricingConfig().allowedAdjustmentModes.includes(mode)||!raw||!pattern.test(raw))throw new Error('Enter one valid number using a single decimal point.');
      state.pricing.adjustmentMode=mode;state.pricing.adjustmentValue=Number(raw);state.pricing.adjustmentReason=reason;calculate();markDirty();render();return true;
    }catch(error){el('guidedAdjustmentError').textContent=clean(error.message,300);return false}finally{adjustmentSubmitting=false}
  }
  async function previewGuidedQuote(){const saved=await saveGuidedDraft();if(!saved.ok||!state.quoteId)return saved;return root.quoteDocumentService.printQuote(state.quoteId)}
  async function duplicateGuidedQuote(){const saved=await saveGuidedDraft();if(!saved.ok)return saved;return root.quoteService.duplicate(state.quoteId)}
  function render(){
    if(!state)return;calculate();el('guidedQuoteNumber').textContent=state.quoteNumber||'New draft';renderStatus();
    document.querySelectorAll('[data-guided-step]').forEach(button=>{const step=button.dataset.guidedStep;button.classList.toggle('current',step===state.currentStep);button.classList.toggle('completed',state.completedSteps.includes(step));button.setAttribute('aria-current',step===state.currentStep?'step':'false')});
    document.querySelectorAll('[data-guided-panel]').forEach(panel=>panel.classList.toggle('current',panel.dataset.guidedPanel===state.currentStep));
    document.querySelectorAll('[data-customer-mode]').forEach(button=>button.classList.toggle('selected',button.dataset.customerMode===state.customer.mode));
    el('guidedExistingPane').hidden=state.customer.mode!=='existing';el('guidedNewPane').hidden=state.customer.mode!=='new';el('guidedSelectedCustomer').hidden=!state.customer.customerId;el('guidedSelectedCustomerText').textContent=state.customer.selectedLabel||'';
    const c=customerSnapshot(),fields={guidedCustomerName:c.firstName,guidedBusinessName:c.businessName,guidedPhone:c.phone,guidedEmail:c.email,guidedAddress:c.address,guidedCity:c.city,guidedState:c.state,guidedZip:c.zipCode,guidedLanguage:c.preferredLanguage,guidedCustomerNotes:c.notes,guidedNotes:state.notes,guidedTeamSize:state.trailer.recommendationContext.numberOfWorkers};Object.entries(fields).forEach(([id,value])=>{if(el(id)&&document.activeElement!==el(id))el(id).value=value||''});
    el('guidedUpdateScope').value=state.customer.updateScope;validateCustomer();el('guidedCustomerValidation').textContent=Object.values(state.customer.validationStatus.errors).join(' ');renderDuplicates();renderTrailerCards();renderRecommendation();renderEquipment();renderPricing();renderReview();renderSummary();el('guidedWarning').textContent=state.warnings.join(' ');
    el('guidedBack').disabled=state.currentStep==='customer';el('guidedContinue').hidden=state.currentStep==='review';
  }
  function onInput(event){
    const map={guidedCustomerName:'firstName',guidedBusinessName:'businessName',guidedPhone:'phone',guidedEmail:'email',guidedAddress:'address',guidedCity:'city',guidedState:'state',guidedZip:'zipCode',guidedLanguage:'preferredLanguage',guidedCustomerNotes:'notes'};
    if(map[event.target.id]){customerSnapshot()[map[event.target.id]]=clean(event.target.value,event.target.id==='guidedCustomerNotes'?1000:254);validateCustomer();markDirty();renderSummary();clearTimeout(duplicateTimer);duplicateTimer=setTimeout(detectDuplicates,500)}
    if(event.target.id==='guidedCustomerSearch'){clearTimeout(searchTimer);searchTimer=setTimeout(()=>searchCustomers(event.target.value),300)}
    if(event.target.id==='guidedTeamSize'){state.trailer.recommendationContext.numberOfWorkers=Math.max(0,Math.min(50,Number(event.target.value)||0));updateRecommendation()}
    if(event.target.id==='guidedNotes'){state.notes=clean(event.target.value,2000);markDirty()}
    if(event.target.id==='guidedAdjustmentReason'){state.pricing.adjustmentReason=clean(event.target.value,500);markDirty();renderSummary()}
    if(event.target.id==='guidedEquipmentSearch'){clearTimeout(equipmentSearchTimer);equipmentSearchTimer=setTimeout(()=>{state.equipment.searchQuery=clean(event.target.value,120);renderEquipment()},300)}
    if(event.target.id==='guidedTemplateSearch')renderTemplates()
    if(event.target.dataset.equipmentQuantity)changeEquipmentQuantity(event.target.dataset.equipmentQuantity,event.target.value)
  }
  function onClick(event){
    const button=event.target.closest('button');if(!button)return;
    if(button.id==='guidedStartTemplates'){el('guidedTemplateBrowser').hidden=false;renderTemplates()}if(button.id==='guidedStartScratch')startFromScratch();if(button.dataset.templatePreview)showTemplatePreview(button.dataset.templatePreview);if(button.dataset.templateFavorite)toggleTemplateFavorite(button.dataset.templateFavorite);if(button.id==='guidedApplyTemplate')applySelectedTemplate(state.template?'merge':'replace');if(button.id==='guidedCancelTemplatePreview'){templatePreview=null;el('guidedTemplatePreview').hidden=true}
    if(button.dataset.guidedStep)goToGuidedStep(button.dataset.guidedStep);if(button.dataset.customerMode)setCustomerMode(button.dataset.customerMode);if(button.dataset.customerId)selectCustomer(button.dataset.customerId).catch(error=>{state.warnings=[error.message];render()});if(button.dataset.trailerId)try{selectTrailer(button.dataset.trailerId)}catch(error){state.warnings=[error.message];render()}
    if(button.dataset.equipmentCategory){state.equipment.selectedCategory=button.dataset.equipmentCategory;renderEquipment()}
    if(button.dataset.equipmentAction){const id=button.dataset.equipmentId,action=button.dataset.equipmentAction,item=equipmentItem(id);if(action==='add')addEquipment(id);if(action==='remove')removeEquipment(id);if(action==='favorite')toggleFavorite(id);if(action==='increase')changeEquipmentQuantity(id,(item?.quantity||0)+1);if(action==='decrease')changeEquipmentQuantity(id,(item?.quantity||1)-1);if(action==='details'){const detail=document.querySelector(`[data-equipment-details="${CSS.escape(id)}"]`);if(detail)detail.hidden=!detail.hidden}}
    if(button.id==='guidedEquipmentClear'){state.equipment.searchQuery='';el('guidedEquipmentSearch').value='';renderEquipment()}
    if(button.id==='guidedChangeCustomer')setCustomerMode('existing');if(button.id==='guidedBack')goToGuidedStep(STEPS[Math.max(0,STEPS.indexOf(state.currentStep)-1)]);if(button.id==='guidedContinue')goToGuidedStep(STEPS[Math.min(4,STEPS.indexOf(state.currentStep)+1)]);
    if(['guidedSave','guidedSaveDraft','guidedReviewSave'].includes(button.id))saveGuidedDraft();if(button.id==='guidedApplyAdjustment')applyCommercialAdjustment();if(button.id==='guidedPreview'||button.id==='guidedPrint')previewGuidedQuote().catch(error=>{state.warnings=[clean(error.message,300)];render()});if(button.id==='guidedDuplicate')duplicateGuidedQuote().then(result=>{if(result?.ok)state.warnings=[`Duplicate created: ${result.quote?.quoteNumber||result.record?.quoteNumber||'new quote'}`]}).catch(error=>{state.warnings=[clean(error.message,300)];render()});if(button.id==='guidedMarkReady'&&!blockingWarnings().length){state.status='Ready';markDirty();render()}if(button.id==='guidedExit')cancelGuidedQuote();if(button.id==='guidedAdvanced')saveGuidedDraft().then(()=>{close();root.currentEditingQuoteId=state.quoteId;root.showQuoteBuilder();if(!root.activeBranch)root.pickBranch(root.COMPANY_BRANCH_CODE)});if(button.dataset.returnStep)goToGuidedStep(button.dataset.returnStep);if(button.id==='guidedReturnEdit')goToGuidedStep('customer');if(button.id==='guidedViewDetails')el('guidedTrailerSecondary').hidden=!el('guidedTrailerSecondary').hidden;
  }
  function onChange(event){
    if(event.target.id==='guidedUpdateScope'){state.customer.updateScope=event.target.value==='record'?'record':'snapshot';markDirty()}
    if(event.target.id==='guidedBusinessConcept'){state.trailer.recommendationContext.businessConceptId=validId(event.target.value)?event.target.value:'';updateRecommendation()}
    if(event.target.id==='guidedAdjustmentMode'&&pricingConfig().allowedAdjustmentModes.includes(event.target.value)){state.pricing.adjustmentMode=event.target.value;el('guidedAdjustmentValue').value=''}
    if(event.target.id==='guidedTemplateFilter')renderTemplates()
  }
  function build(){
    const host=document.createElement('section');host.id='guidedQuoteBuilder';host.className='guided-builder';host.setAttribute('aria-label','Guided Quote Builder');
    host.innerHTML=`<header class="guided-header"><div><h1 class="guided-title">New Quote</h1><div class="guided-header-meta"><span id="guidedQuoteNumber">New draft</span> · Draft</div></div><span id="guidedSaveStatus" class="guided-save-state">Saved</span><div class="guided-spacer"></div><button class="button button--primary" id="guidedSave" type="button">Save</button><button class="button button--outline" id="guidedExit" type="button">Exit</button></header>
    <section id="guidedStartOptions" class="guided-template-start"><h2>How would you like to begin?</h2><div class="guided-template-start-actions"><button class="button button--primary" id="guidedStartTemplates" type="button">Start from Template</button><button class="button button--outline" id="guidedStartScratch" type="button">Start from Scratch</button><button class="button button--outline" id="guidedContinueDraft" type="button">Continue Draft</button></div><div id="guidedTemplateBrowser" hidden><div class="guided-field"><label for="guidedTemplateSearch">Search templates</label><input id="guidedTemplateSearch" type="search" maxlength="120"></div><label for="guidedTemplateFilter">Filter</label><select id="guidedTemplateFilter"><option value="active">Active</option><option value="all">All</option><option value="favorites">Favorite Templates</option><option value="recent">Recently Used Templates</option></select><div id="guidedTemplateCards" class="guided-cards"></div><p id="guidedTemplateEmpty" hidden>No templates match your search.</p><aside id="guidedTemplatePreview" class="guided-selected" hidden><h3 id="guidedTemplatePreviewTitle"></h3><p id="guidedTemplatePreviewBody"></p><button class="button button--primary" id="guidedApplyTemplate" type="button">Apply Template</button><button class="button button--ghost" id="guidedCancelTemplatePreview" type="button">Cancel</button></aside></div></section>
    <div id="guidedQuoteWorkspace"><nav class="guided-progress" aria-label="Quote progress">${STEPS.map(s=>`<button type="button" class="guided-step" data-guided-step="${s}">${LABELS[s]}</button>`).join('')}</nav><div class="guided-layout"><main class="guided-main"><div id="guidedWarning" class="guided-warning" role="alert"></div>
    <section class="guided-panel" data-guided-panel="customer"><h2>Who is this quote for?</h2><p>Choose a customer or add the essentials for a new project.</p><div class="guided-mode-switch"><button type="button" data-customer-mode="existing">Existing Customer</button><button type="button" data-customer-mode="new">New Customer</button></div>
    <div id="guidedExistingPane"><div id="guidedSelectedCustomer" class="guided-selected"><strong>Selected customer</strong><span id="guidedSelectedCustomerText"></span><button type="button" id="guidedChangeCustomer">Change Customer</button><label>When details change<select id="guidedUpdateScope"><option value="snapshot">Update this quote only</option><option value="record">Update customer record</option></select></label></div><div class="guided-field"><label for="guidedCustomerSearch">Search by name, business, phone, or email</label><input id="guidedCustomerSearch" type="search" autocomplete="off"></div><div id="guidedCustomerResults" class="guided-customer-results"></div><p id="guidedSearchEmpty" hidden>No matching customers.</p><h3>Recent customers</h3><div id="guidedRecentCustomers" class="guided-customer-results"></div><p id="guidedRecentEmpty" hidden>No recent customers.</p></div>
    <div id="guidedNewPane"><div class="guided-field"><label for="guidedCustomerName">Customer Name *</label><input id="guidedCustomerName" autocomplete="name" maxlength="120"></div><div class="guided-field"><label for="guidedBusinessName">Business Name</label><input id="guidedBusinessName" maxlength="160"></div><div class="guided-field"><label for="guidedPhone">Phone</label><input id="guidedPhone" inputmode="tel" maxlength="40"></div><div class="guided-field"><label for="guidedEmail">Email</label><input id="guidedEmail" type="email" maxlength="254"></div><details><summary>More details</summary><div class="guided-field"><label for="guidedAddress">Address</label><input id="guidedAddress" maxlength="254"></div><div class="guided-field"><label for="guidedCity">City</label><input id="guidedCity" maxlength="120"></div><div class="guided-field"><label for="guidedState">State</label><input id="guidedState" maxlength="80"></div><div class="guided-field"><label for="guidedZip">ZIP Code</label><input id="guidedZip" maxlength="10"></div><div class="guided-field"><label for="guidedLanguage">Preferred Language</label><input id="guidedLanguage" maxlength="80"></div><div class="guided-field"><label for="guidedCustomerNotes">Notes</label><textarea id="guidedCustomerNotes" maxlength="1000"></textarea></div></details><div id="guidedCustomerValidation" class="guided-error" role="alert"></div><aside id="guidedDuplicateWarning" class="guided-duplicate" hidden><strong>Possible existing customer</strong><p>You can use a matching customer or continue creating this one.</p><div id="guidedDuplicateResults"></div></aside></div></section>
    <section class="guided-panel" data-guided-panel="trailer"><h2>Choose the right trailer</h2><p>Tell us about the project for a simple catalog-based recommendation.</p><div class="guided-recommendation-fields"><div class="guided-field"><label for="guidedBusinessConcept">Business Concept</label><select id="guidedBusinessConcept"><option value="">Choose a concept (optional)</option></select></div><div class="guided-field"><label for="guidedTeamSize">People Working Inside</label><input id="guidedTeamSize" type="number" min="0" max="50"></div></div><aside id="guidedRecommendation" hidden><strong>Recommended for your project</strong><p id="guidedRecommendationText"></p></aside><div id="guidedTrailerCards" class="guided-cards"></div><aside id="guidedTrailerDetails" class="guided-selected" hidden><strong>Selected trailer</strong><p id="guidedTrailerDetailsText"></p><button type="button" id="guidedViewDetails">View details</button><p id="guidedTrailerSecondary" hidden></p></aside></section>
    <section class="guided-panel" data-guided-panel="equipment"><h2>Select equipment</h2><p>Browse one category at a time or search the active profile catalog.</p><div id="guidedEquipmentCategories" class="guided-equipment-categories"></div><div class="guided-equipment-search"><input id="guidedEquipmentSearch" type="search" placeholder="Search name, SKU, description, category, or tags"><button type="button" id="guidedEquipmentClear">Clear</button></div><div class="guided-equipment-workspace"><div><div id="guidedEquipmentList" class="guided-equipment-cards"></div><p id="guidedEquipmentEmpty" hidden>No equipment matches your search.</p></div><aside class="guided-selected-equipment"><h3>Selected Equipment</h3><div id="guidedSelectedEquipment"></div><p id="guidedSelectedEquipmentEmpty">No equipment selected yet.</p><strong>Equipment subtotal: <span id="guidedEquipmentSubtotal">$0.00</span></strong></aside></div></section>
    <section class="guided-panel" data-guided-panel="pricing"><h2>Pricing</h2><p>Review the calculated price, then make one simple commercial adjustment if needed.</p><div id="guidedPricingBreakdown" class="guided-pricing-breakdown"></div><div class="guided-final-total">Final total <strong id="guidedFinalTotal"></strong></div><section id="guidedAdjustmentControls" class="guided-adjustment"><h3>Adjust Price</h3><div class="guided-field"><label for="guidedAdjustmentMode">Adjustment type</label><select id="guidedAdjustmentMode"></select></div><div class="guided-field"><label for="guidedAdjustmentValue">Value</label><input id="guidedAdjustmentValue" inputmode="decimal" maxlength="40"></div><div class="guided-field"><label for="guidedAdjustmentReason">Adjustment Reason</label><textarea id="guidedAdjustmentReason" maxlength="500"></textarea></div><p id="guidedAdjustmentError" class="guided-error" role="alert"></p><button class="button button--primary" id="guidedApplyAdjustment" type="button">Adjust Price</button></section><details id="guidedAdvancedPricing"><summary>Advanced Pricing</summary><p>Fees, discounts, taxes, delivery, and services are calculated from the active profile. Item prices cannot be edited here.</p></details></section>
    <section class="guided-panel" data-guided-panel="review"><h2>Review</h2><p>Confirm the customer, trailer, equipment, and final price before saving.</p><div id="guidedReviewSections" class="guided-review-sections"></div><div class="guided-field"><label for="guidedNotes">Project Notes</label><textarea id="guidedNotes" maxlength="2000"></textarea></div><div class="guided-review-actions"><button class="button button--primary" id="guidedReviewSave" type="button">Save Draft</button><button class="button button--outline" id="guidedPreview" type="button">Preview Quote</button><button class="button button--outline" id="guidedPrint" type="button">Print / Save as PDF</button><button class="button button--outline" id="guidedAdvanced" type="button">Open Advanced Builder</button><button class="button button--outline" id="guidedDuplicate" type="button">Duplicate</button><button class="button button--outline" id="guidedMarkReady" type="button">Mark as Ready</button><button class="button button--ghost" data-return-step="customer" type="button">Return to Customer</button><button class="button button--ghost" data-return-step="trailer" type="button">Return to Trailer</button><button class="button button--ghost" data-return-step="equipment" type="button">Return to Equipment</button><button class="button button--ghost" data-return-step="pricing" type="button">Return to Pricing</button></div></section></main>
    <aside class="guided-summary"><h2>Quote Summary</h2><dl><dt>Customer</dt><dd id="guidedSummaryCustomer"></dd><dt>Business</dt><dd id="guidedSummaryBusiness"></dd><dt>Trailer</dt><dd id="guidedSummaryTrailer"></dd><dt>Base price</dt><dd id="guidedSummaryBase"></dd><dt>Equipment items</dt><dd id="guidedSummaryEquipmentCount"></dd><dt>Equipment subtotal</dt><dd id="guidedSummaryEquipmentSubtotal"></dd><dt>Subtotal</dt><dd id="guidedSummarySubtotal"></dd><dt>Adjustment</dt><dd id="guidedSummaryAdjustment"></dd><dt>Final total</dt><dd id="guidedSummaryTotal"></dd><dt>Current step</dt><dd id="guidedSummaryStep"></dd><dt>Save status</dt><dd id="guidedSummaryStatus"></dd><dt>Warnings</dt><dd id="guidedSummaryWarnings"></dd></dl></aside></div><footer class="guided-nav"><button class="button button--outline" id="guidedBack" type="button">Back</button><button class="button button--ghost" id="guidedSaveDraft" type="button">Save Draft</button><button class="button button--primary" id="guidedContinue" type="button">Continue</button></footer></div>`;
    document.body.appendChild(host);host.addEventListener('click',onClick);host.addEventListener('input',onInput);host.addEventListener('change',onChange);
  }
  async function initialize(){
    if(initialized||!root.appProfile?.quoteBuilder?.guidedMode)return;build();initialized=true;await Promise.all([loadEquipmentPreferences(),loadTemplatePreferences()]);
    const concept=el('guidedBusinessConcept');root.profileCatalogService.listServices().forEach(item=>{const o=document.createElement('option');o.value=item.id;o.textContent=item.name;concept.appendChild(o)});
  }
  root.guidedQuoteBuilder=Object.freeze({initialize,createGuidedQuote,startFromScratch,showTemplatePreview,applySelectedTemplate,changeTemplate,removeAppliedTemplate,loadGuidedQuote,updateGuidedQuoteSection,goToGuidedStep,saveGuidedDraft,resumeGuidedDraft,cancelGuidedQuote,getGuidedQuoteSummary,detectDuplicates,selectCustomer,selectTrailer,applyCommercialAdjustment,previewGuidedQuote,duplicateGuidedQuote,validateReady:()=>({valid:blockingWarnings().length===0,warnings:blockingWarnings()}),getState:()=>clone(state),steps:STEPS});
})(window);
