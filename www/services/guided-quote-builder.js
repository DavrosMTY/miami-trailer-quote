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
  let state=null,saveTimer=null,savePromise=null,searchTimer=null,duplicateTimer=null,cancelled=false,initialized=false,customerSearchToken=0;

  function blankCustomer(){
    return {customerId:null,mode:'new',snapshot:{id:null,firstName:'',lastName:'',businessName:'',phone:'',phoneNormalized:'',email:'',address:'',city:'',state:'',zipCode:'',preferredLanguage:'English',notes:''},validationStatus:{valid:false,errors:{}},updateScope:'snapshot',possibleDuplicates:[],selectedLabel:''};
  }
  function blankTrailer(){
    return {trailerId:null,snapshot:null,basePriceCents:0,recommendationContext:{businessConceptId:'',numberOfWorkers:0,recommendedTrailerIds:[]},selectedAt:null,catalogVersion:root.profileCatalogService.getCatalogDiagnostics().catalogVersion};
  }
  function initialState(){
    const timestamp=now();
    return {quoteId:null,quoteNumber:null,status:'Draft',currentStep:'customer',completedSteps:[],customer:blankCustomer(),trailer:blankTrailer(),equipment:[],pricing:{trailerBase:0,equipmentSubtotal:0,fees:0,subtotal:0,adjustment:0,total:0},notes:'',warnings:[],dirty:false,createdAt:timestamp,updatedAt:timestamp,schemaVersion:1,sourceProfileId:root.appProfile.profileId,saveStatus:'Saved'};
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
  function calculate(){
    const price=state.trailer.trailerId?root.profilePricingService.getTrailerBasePrice(state.trailer.trailerId):null;
    const trailerBase=Math.max(0,Number(price?.decimal)||0);state.trailer.basePriceCents=Math.max(0,Number(price?.cents)||0);
    const equipmentSubtotal=state.equipment.reduce((sum,item)=>sum+Math.max(1,Number(item.quantity)||1)*Math.max(0,Number(item.unitPrice)||0),0);
    state.pricing={trailerBase,equipmentSubtotal,fees:0,subtotal:trailerBase+equipmentSubtotal,adjustment:0,total:trailerBase+equipmentSubtotal};
  }
  function validateStep(step){
    if(step==='customer')return validateCustomer().valid;
    if(step==='trailer')return Boolean(state.trailer.trailerId&&root.profileCatalogService.getTrailerById(state.trailer.trailerId));
    return true;
  }
  function metadata(){return {builderMode:'guided',guidedBuilderVersion:'1.1',lastCompletedStep:state.completedSteps.at(-1)||null,currentStep:state.currentStep,sourceProfileId:state.sourceProfileId,guidedState:clone(state)}}
  function toQuote(){
    calculate();const c=customerSnapshot(),t=trailerSnapshot();
    return {id:state.quoteId||undefined,quoteNumber:state.quoteNumber||undefined,status:'Draft',createdAt:state.createdAt,customer:{...c,id:state.customer.customerId||c.id||undefined},customerId:state.customer.customerId||undefined,trailerConfiguration:t?{id:state.trailer.trailerId,catalogItemId:state.trailer.trailerId,title:t.name,trailerSize:t.length,length:t.length,width:t.width,basePrice:state.pricing.trailerBase,basePriceCents:state.trailer.basePriceCents,description:t.description,catalogVersion:state.trailer.catalogVersion,sourceProfileId:state.sourceProfileId,snapshot:clone(t)}:{},equipment:state.equipment.map((x,i)=>({id:x.id,sku:x.sku,description:x.name,name:x.name,quantity:x.quantity,unitPrice:x.unitPrice,subtotal:x.quantity*x.unitPrice,catalogItemId:x.id,sortOrder:i+100,source:'profile-catalog'})),businessConcept:{id:state.trailer.recommendationContext.businessConceptId},calculationBreakdown:{trailerBase:state.pricing.trailerBase,equipmentSubtotal:state.pricing.equipmentSubtotal,grossSubtotal:state.pricing.subtotal,finalTotal:state.pricing.total},finalTotal:state.pricing.total,notes:state.notes,metadata:metadata()};
  }
  function fromQuote(quote){
    if(quote?.metadata?.sourceProfileId!==root.appProfile.profileId)throw new Error('Quote belongs to another profile.');
    const saved=quote?.metadata?.guidedState;if(!saved)throw new Error('Guided draft metadata is unavailable.');
    state={...initialState(),...clone(saved),quoteId:quote.id,quoteNumber:quote.quoteNumber,currentStep:safeStep(saved.currentStep),sourceProfileId:root.appProfile.profileId,saveStatus:'Saved',dirty:false};
    state.customer={...blankCustomer(),...state.customer,snapshot:{...blankCustomer().snapshot,...(quote.customer||{}),...(state.customer?.snapshot||{})}};
    state.customer.customerId=state.customer.customerId||quote.customerId||quote.customer?.id||null;state.customer.snapshot.id=state.customer.customerId;
    state.trailer={...blankTrailer(),...state.trailer};calculate();return state;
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
  async function createGuidedQuote(){cancelled=false;state=initialState();render();open();await renderRecentCustomers();markDirty();return state}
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
  function getGuidedQuoteSummary(){calculate();const c=customerSnapshot();return {customer:clean(c.firstName)||'Not selected',businessName:clean(c.businessName)||'—',trailer:trailerSnapshot()?.name||'Not selected',basePrice:state.pricing.trailerBase,currentStep:LABELS[state.currentStep],itemCount:state.equipment.reduce((n,x)=>n+Number(x.quantity||0),0),...state.pricing,draftStatus:state.saveStatus,warningCount:state.warnings.length}}
  function el(id){return document.getElementById(id)}function open(){el('guidedQuoteBuilder')?.classList.add('is-open')}function close(){el('guidedQuoteBuilder')?.classList.remove('is-open')}function renderStatus(){if(el('guidedSaveStatus'))el('guidedSaveStatus').textContent=state?.saveStatus||''}
  function renderSummary(){if(!state)return;const s=getGuidedQuoteSummary(),pairs={guidedSummaryCustomer:s.customer,guidedSummaryBusiness:s.businessName,guidedSummaryTrailer:s.trailer,guidedSummaryBase:money(s.basePrice),guidedSummaryStep:s.currentStep,guidedSummaryStatus:s.draftStatus,guidedSummaryWarnings:String(s.warningCount)};Object.entries(pairs).forEach(([id,value])=>{if(el(id))el(id).textContent=value})}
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
    if(state.trailer.trailerId&&state.trailer.trailerId!==id&&state.equipment.length)state.warnings=['Trailer changed. Existing equipment was preserved; review compatibility before continuing.'];
    state.trailer={...state.trailer,trailerId:id,snapshot:clone(item),basePriceCents:price.cents,selectedAt:now(),catalogVersion:root.profileCatalogService.getCatalogDiagnostics().catalogVersion};calculate();markDirty();render();
  }
  function renderRecommendation(){const ids=state.trailer.recommendationContext.recommendedTrailerIds,panel=el('guidedRecommendation');panel.hidden=!ids.length;el('guidedRecommendationText').textContent=ids.length?`Recommended for your project: ${ids.map(id=>root.profileCatalogService.getTrailerById(id)?.name).filter(Boolean).join(', ')}`:''}
  function renderTrailerCards(){
    const box=el('guidedTrailerCards');if(!box)return;const recommended=new Set(state.trailer.recommendationContext.recommendedTrailerIds);
    box.replaceChildren(...root.profileCatalogService.listTrailers({activeOnly:true}).map(item=>{const price=root.profilePricingService.getTrailerBasePrice(item.id);const b=document.createElement('button');b.type='button';b.className=`guided-card${state.trailer.trailerId===item.id?' selected':''}${recommended.has(item.id)?' recommended':''}`;b.dataset.trailerId=item.id;const tags=(item.tags||[]).join(', ')||'Food trailer';b.textContent=`${recommended.has(item.id)?'Recommended · ':''}${item.name} · ${item.length||item.lengthFt||''} ft · ${money(price?.decimal)} · ${item.description||''} · ${tags} · Available`;return b}));
    const selected=trailerSnapshot(),details=el('guidedTrailerDetails');details.hidden=!selected;if(selected){el('guidedTrailerDetailsText').textContent=`${selected.name} · ${selected.length||selected.lengthFt} × ${selected.width||selected.widthFt} ft · ${money(state.pricing.trailerBase)} · Capacity ${selected.recommendedWorkerCapacity||selected.specifications?.recommendedWorkerCapacity||'Not specified'}`;el('guidedTrailerSecondary').textContent=[selected.description,...(selected.tags||[]),selected.metadata?.notes].filter(Boolean).join(' · ')}
  }
  function renderEquipment(){const box=el('guidedEquipmentList');box.replaceChildren(...root.profileCatalogService.listEquipment().map(item=>{const row=document.createElement('label');row.className='guided-equipment-row';const check=document.createElement('input');check.type='checkbox';check.dataset.equipmentId=item.id;const selected=state.equipment.find(x=>x.id===item.id);check.checked=Boolean(selected);const name=document.createElement('span');name.textContent=`${item.name} (${money(item.unitPrice)})`;const qty=document.createElement('input');qty.type='number';qty.min='1';qty.max='99';qty.value=selected?.quantity||1;qty.dataset.quantityFor=item.id;qty.disabled=!selected;const total=document.createElement('strong');total.textContent=money((selected?.quantity||0)*item.unitPrice);row.append(check,name,qty,total);return row}))}
  function render(){
    if(!state)return;calculate();el('guidedQuoteNumber').textContent=state.quoteNumber||'New draft';renderStatus();
    document.querySelectorAll('[data-guided-step]').forEach(button=>{const step=button.dataset.guidedStep;button.classList.toggle('current',step===state.currentStep);button.classList.toggle('completed',state.completedSteps.includes(step));button.setAttribute('aria-current',step===state.currentStep?'step':'false')});
    document.querySelectorAll('[data-guided-panel]').forEach(panel=>panel.classList.toggle('current',panel.dataset.guidedPanel===state.currentStep));
    document.querySelectorAll('[data-customer-mode]').forEach(button=>button.classList.toggle('selected',button.dataset.customerMode===state.customer.mode));
    el('guidedExistingPane').hidden=state.customer.mode!=='existing';el('guidedNewPane').hidden=state.customer.mode!=='new';el('guidedSelectedCustomer').hidden=!state.customer.customerId;el('guidedSelectedCustomerText').textContent=state.customer.selectedLabel||'';
    const c=customerSnapshot(),fields={guidedCustomerName:c.firstName,guidedBusinessName:c.businessName,guidedPhone:c.phone,guidedEmail:c.email,guidedAddress:c.address,guidedCity:c.city,guidedState:c.state,guidedZip:c.zipCode,guidedLanguage:c.preferredLanguage,guidedCustomerNotes:c.notes,guidedNotes:state.notes,guidedTeamSize:state.trailer.recommendationContext.numberOfWorkers};Object.entries(fields).forEach(([id,value])=>{if(el(id)&&document.activeElement!==el(id))el(id).value=value||''});
    el('guidedUpdateScope').value=state.customer.updateScope;validateCustomer();el('guidedCustomerValidation').textContent=Object.values(state.customer.validationStatus.errors).join(' ');renderDuplicates();renderTrailerCards();renderRecommendation();renderEquipment();renderSummary();el('guidedWarning').textContent=state.warnings.join(' ');
    el('guidedBack').disabled=state.currentStep==='customer';el('guidedContinue').hidden=state.currentStep==='review';el('guidedPricing').textContent=`Trailer base ${money(state.pricing.trailerBase)} · Equipment ${money(state.pricing.equipmentSubtotal)} · Fees ${money(state.pricing.fees)} · Total ${money(state.pricing.total)}`;const summary=getGuidedQuoteSummary();el('guidedReview').textContent=`${summary.customer} · ${summary.trailer} · ${summary.itemCount} item(s) · ${money(state.pricing.total)} · Draft`;
  }
  function onInput(event){
    const map={guidedCustomerName:'firstName',guidedBusinessName:'businessName',guidedPhone:'phone',guidedEmail:'email',guidedAddress:'address',guidedCity:'city',guidedState:'state',guidedZip:'zipCode',guidedLanguage:'preferredLanguage',guidedCustomerNotes:'notes'};
    if(map[event.target.id]){customerSnapshot()[map[event.target.id]]=clean(event.target.value,event.target.id==='guidedCustomerNotes'?1000:254);validateCustomer();markDirty();renderSummary();clearTimeout(duplicateTimer);duplicateTimer=setTimeout(detectDuplicates,500)}
    if(event.target.id==='guidedCustomerSearch'){clearTimeout(searchTimer);searchTimer=setTimeout(()=>searchCustomers(event.target.value),300)}
    if(event.target.id==='guidedTeamSize'){state.trailer.recommendationContext.numberOfWorkers=Math.max(0,Math.min(50,Number(event.target.value)||0));updateRecommendation()}
    if(event.target.id==='guidedNotes'){state.notes=clean(event.target.value,2000);markDirty()}
    if(event.target.dataset.quantityFor){const item=state.equipment.find(x=>x.id===event.target.dataset.quantityFor);if(item){item.quantity=Math.min(99,Math.max(1,Number(event.target.value)||1));calculate();markDirty();render()}}
  }
  function onClick(event){
    const button=event.target.closest('button');if(!button)return;
    if(button.dataset.guidedStep)goToGuidedStep(button.dataset.guidedStep);if(button.dataset.customerMode)setCustomerMode(button.dataset.customerMode);if(button.dataset.customerId)selectCustomer(button.dataset.customerId).catch(error=>{state.warnings=[error.message];render()});if(button.dataset.trailerId)try{selectTrailer(button.dataset.trailerId)}catch(error){state.warnings=[error.message];render()}
    if(button.id==='guidedChangeCustomer')setCustomerMode('existing');if(button.id==='guidedBack')goToGuidedStep(STEPS[Math.max(0,STEPS.indexOf(state.currentStep)-1)]);if(button.id==='guidedContinue')goToGuidedStep(STEPS[Math.min(4,STEPS.indexOf(state.currentStep)+1)]);
    if(['guidedSave','guidedSaveDraft','guidedReviewSave'].includes(button.id))saveGuidedDraft();if(button.id==='guidedExit')cancelGuidedQuote();if(button.id==='guidedAdvanced')saveGuidedDraft().then(()=>{close();root.currentEditingQuoteId=state.quoteId;root.showQuoteBuilder();if(!root.activeBranch)root.pickBranch(root.COMPANY_BRANCH_CODE)});if(button.id==='guidedReturnEdit')goToGuidedStep('customer');if(button.id==='guidedViewDetails')el('guidedTrailerSecondary').hidden=!el('guidedTrailerSecondary').hidden;
  }
  function onChange(event){
    if(event.target.id==='guidedUpdateScope'){state.customer.updateScope=event.target.value==='record'?'record':'snapshot';markDirty()}
    if(event.target.id==='guidedBusinessConcept'){state.trailer.recommendationContext.businessConceptId=validId(event.target.value)?event.target.value:'';updateRecommendation()}
    if(event.target.dataset.equipmentId){const item=root.profileCatalogService.getEquipmentById(event.target.dataset.equipmentId);state.equipment=event.target.checked?[...state.equipment,{id:item.id,name:item.name,sku:item.sku,unitPrice:Math.max(0,Number(item.unitPrice)||0),quantity:1,categoryId:item.categoryId}]:state.equipment.filter(x=>x.id!==item.id);calculate();markDirty();render()}
  }
  function build(){
    const host=document.createElement('section');host.id='guidedQuoteBuilder';host.className='guided-builder';host.setAttribute('aria-label','Guided Quote Builder');
    host.innerHTML=`<header class="guided-header"><div><h1 class="guided-title">New Quote</h1><div class="guided-header-meta"><span id="guidedQuoteNumber">New draft</span> · Draft</div></div><span id="guidedSaveStatus" class="guided-save-state">Saved</span><div class="guided-spacer"></div><button class="button button--primary" id="guidedSave" type="button">Save</button><button class="button button--outline" id="guidedExit" type="button">Exit</button></header><nav class="guided-progress" aria-label="Quote progress">${STEPS.map(s=>`<button type="button" class="guided-step" data-guided-step="${s}">${LABELS[s]}</button>`).join('')}</nav><div class="guided-layout"><main class="guided-main"><div id="guidedWarning" class="guided-warning" role="alert"></div>
    <section class="guided-panel" data-guided-panel="customer"><h2>Who is this quote for?</h2><p>Choose a customer or add the essentials for a new project.</p><div class="guided-mode-switch"><button type="button" data-customer-mode="existing">Existing Customer</button><button type="button" data-customer-mode="new">New Customer</button></div>
    <div id="guidedExistingPane"><div id="guidedSelectedCustomer" class="guided-selected"><strong>Selected customer</strong><span id="guidedSelectedCustomerText"></span><button type="button" id="guidedChangeCustomer">Change Customer</button><label>When details change<select id="guidedUpdateScope"><option value="snapshot">Update this quote only</option><option value="record">Update customer record</option></select></label></div><div class="guided-field"><label for="guidedCustomerSearch">Search by name, business, phone, or email</label><input id="guidedCustomerSearch" type="search" autocomplete="off"></div><div id="guidedCustomerResults" class="guided-customer-results"></div><p id="guidedSearchEmpty" hidden>No matching customers.</p><h3>Recent customers</h3><div id="guidedRecentCustomers" class="guided-customer-results"></div><p id="guidedRecentEmpty" hidden>No recent customers.</p></div>
    <div id="guidedNewPane"><div class="guided-field"><label for="guidedCustomerName">Customer Name *</label><input id="guidedCustomerName" autocomplete="name" maxlength="120"></div><div class="guided-field"><label for="guidedBusinessName">Business Name</label><input id="guidedBusinessName" maxlength="160"></div><div class="guided-field"><label for="guidedPhone">Phone</label><input id="guidedPhone" inputmode="tel" maxlength="40"></div><div class="guided-field"><label for="guidedEmail">Email</label><input id="guidedEmail" type="email" maxlength="254"></div><details><summary>More details</summary><div class="guided-field"><label for="guidedAddress">Address</label><input id="guidedAddress" maxlength="254"></div><div class="guided-field"><label for="guidedCity">City</label><input id="guidedCity" maxlength="120"></div><div class="guided-field"><label for="guidedState">State</label><input id="guidedState" maxlength="80"></div><div class="guided-field"><label for="guidedZip">ZIP Code</label><input id="guidedZip" maxlength="10"></div><div class="guided-field"><label for="guidedLanguage">Preferred Language</label><input id="guidedLanguage" maxlength="80"></div><div class="guided-field"><label for="guidedCustomerNotes">Notes</label><textarea id="guidedCustomerNotes" maxlength="1000"></textarea></div></details><div id="guidedCustomerValidation" class="guided-error" role="alert"></div><aside id="guidedDuplicateWarning" class="guided-duplicate" hidden><strong>Possible existing customer</strong><p>You can use a matching customer or continue creating this one.</p><div id="guidedDuplicateResults"></div></aside></div></section>
    <section class="guided-panel" data-guided-panel="trailer"><h2>Choose the right trailer</h2><p>Tell us about the project for a simple catalog-based recommendation.</p><div class="guided-recommendation-fields"><div class="guided-field"><label for="guidedBusinessConcept">Business Concept</label><select id="guidedBusinessConcept"><option value="">Choose a concept (optional)</option></select></div><div class="guided-field"><label for="guidedTeamSize">People Working Inside</label><input id="guidedTeamSize" type="number" min="0" max="50"></div></div><aside id="guidedRecommendation" hidden><strong>Recommended for your project</strong><p id="guidedRecommendationText"></p></aside><div id="guidedTrailerCards" class="guided-cards"></div><aside id="guidedTrailerDetails" class="guided-selected" hidden><strong>Selected trailer</strong><p id="guidedTrailerDetailsText"></p><button type="button" id="guidedViewDetails">View details</button><p id="guidedTrailerSecondary" hidden></p></aside></section>
    <section class="guided-panel" data-guided-panel="equipment"><h2>Equipment</h2><p>Choose basic equipment and quantities.</p><div id="guidedEquipmentList"></div></section><section class="guided-panel" data-guided-panel="pricing"><h2>Pricing</h2><p id="guidedPricing"></p><p>Advanced adjustments are unavailable in this phase.</p></section><section class="guided-panel" data-guided-panel="review"><h2>Review</h2><p id="guidedReview"></p><div class="guided-field"><label for="guidedNotes">Notes</label><textarea id="guidedNotes"></textarea></div><button class="button button--primary" id="guidedReviewSave" type="button">Save Draft</button> <button class="button button--outline" id="guidedAdvanced" type="button">Open Advanced Builder</button> <button class="button button--ghost" id="guidedReturnEdit" type="button">Return to Edit</button></section></main>
    <aside class="guided-summary"><h2>Quote Summary</h2><dl><dt>Customer</dt><dd id="guidedSummaryCustomer"></dd><dt>Business</dt><dd id="guidedSummaryBusiness"></dd><dt>Trailer</dt><dd id="guidedSummaryTrailer"></dd><dt>Base price</dt><dd id="guidedSummaryBase"></dd><dt>Current step</dt><dd id="guidedSummaryStep"></dd><dt>Save status</dt><dd id="guidedSummaryStatus"></dd><dt>Warnings</dt><dd id="guidedSummaryWarnings"></dd></dl></aside></div><footer class="guided-nav"><button class="button button--outline" id="guidedBack" type="button">Back</button><button class="button button--ghost" id="guidedSaveDraft" type="button">Save Draft</button><button class="button button--primary" id="guidedContinue" type="button">Continue</button></footer>`;
    document.body.appendChild(host);host.addEventListener('click',onClick);host.addEventListener('input',onInput);host.addEventListener('change',onChange);
  }
  async function initialize(){
    if(initialized||!root.appProfile?.quoteBuilder?.guidedMode)return;build();initialized=true;
    const concept=el('guidedBusinessConcept');root.profileCatalogService.listServices().forEach(item=>{const o=document.createElement('option');o.value=item.id;o.textContent=item.name;concept.appendChild(o)});
  }
  root.guidedQuoteBuilder=Object.freeze({initialize,createGuidedQuote,loadGuidedQuote,updateGuidedQuoteSection,goToGuidedStep,saveGuidedDraft,resumeGuidedDraft,cancelGuidedQuote,getGuidedQuoteSummary,detectDuplicates,selectCustomer,selectTrailer,getState:()=>clone(state),steps:STEPS});
})(window);
