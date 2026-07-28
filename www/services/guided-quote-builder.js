(function guidedQuoteBuilderModule(root) {
  'use strict';
  const STEPS = Object.freeze(['customer','trailer','equipment','pricing','review']);
  const LABELS = Object.freeze({customer:'Customer',trailer:'Trailer',equipment:'Equipment',pricing:'Pricing',review:'Review'});
  const clone = value => JSON.parse(JSON.stringify(value ?? null));
  const now = () => new Date().toISOString();
  const money = value => new Intl.NumberFormat(root.appProfile?.defaultLocale || 'en-US',{style:'currency',currency:root.appProfile?.currency || 'USD'}).format(Number(value)||0);
  let state = null, saveTimer = null, savePromise = null, cancelled = false, initialized = false;

  function initialState() {
    const timestamp=now();
    return {quoteId:null,quoteNumber:null,status:'Draft',currentStep:'customer',completedSteps:[],customer:{id:null,firstName:'',lastName:'',businessName:'',phone:'',email:''},trailer:null,equipment:[],pricing:{trailerBase:0,equipmentSubtotal:0,fees:0,subtotal:0,adjustment:0,total:0},notes:'',warnings:[],dirty:false,createdAt:timestamp,updatedAt:timestamp,schemaVersion:1,sourceProfileId:root.appProfile.profileId,saveStatus:'Saved'};
  }
  function safeStep(step){return STEPS.includes(step)?step:'customer'}
  function calculate(){
    const trailerBase=Math.max(0,Number(state.trailer?.basePrice)||0);
    const equipmentSubtotal=state.equipment.reduce((sum,item)=>sum+(Math.max(1,Number(item.quantity)||1)*Math.max(0,Number(item.unitPrice)||0)),0);
    const fees=0,adjustment=0,subtotal=trailerBase+equipmentSubtotal+fees;
    state.pricing={trailerBase,equipmentSubtotal,fees,subtotal,adjustment,total:subtotal+adjustment};
  }
  function validateStep(step){
    if(step==='customer')return Boolean(String(state.customer.firstName||'').trim()||String(state.customer.businessName||'').trim());
    if(step==='trailer')return Boolean(state.trailer?.id);
    return true;
  }
  function metadata(){return {builderMode:'guided',guidedBuilderVersion:'1.0',lastCompletedStep:state.completedSteps.at(-1)||null,currentStep:state.currentStep,sourceProfileId:state.sourceProfileId,guidedState:clone(state)}}
  function toQuote(){
    calculate();
    return {id:state.quoteId||undefined,quoteNumber:state.quoteNumber||undefined,status:'Draft',createdAt:state.createdAt,customer:state.customer,trailerConfiguration:state.trailer?{id:state.trailer.id,title:state.trailer.name,trailerSize:state.trailer.length,length:state.trailer.length,width:state.trailer.width,basePrice:state.trailer.basePrice,description:state.trailer.description}: {},equipment:state.equipment.map((x,i)=>({id:x.id,sku:x.sku,description:x.name,name:x.name,quantity:x.quantity,unitPrice:x.unitPrice,subtotal:x.quantity*x.unitPrice,catalogItemId:x.id,sortOrder:i+100,source:'profile-catalog'})),calculationBreakdown:{trailerBase:state.pricing.trailerBase,equipmentSubtotal:state.pricing.equipmentSubtotal,grossSubtotal:state.pricing.subtotal,finalTotal:state.pricing.total},finalTotal:state.pricing.total,notes:state.notes,metadata:metadata()};
  }
  function fromQuote(quote){
    if(quote?.metadata?.sourceProfileId!==root.appProfile.profileId)throw new Error('Quote belongs to another profile.');
    const saved=quote?.metadata?.guidedState;
    if(!saved)throw new Error('Guided draft metadata is unavailable.');
    state={...initialState(),...clone(saved),quoteId:quote.id,quoteNumber:quote.quoteNumber,currentStep:safeStep(saved.currentStep),sourceProfileId:root.appProfile.profileId,saveStatus:'Saved',dirty:false};
    calculate(); return state;
  }
  function markDirty(){
    if(cancelled)return; state.dirty=true;state.updatedAt=now();state.saveStatus='Saving';renderStatus();renderSummary();
    if(root.appProfile.quoteBuilder.autoSaveDraft){clearTimeout(saveTimer);saveTimer=setTimeout(()=>saveGuidedDraft(),root.appProfile.quoteBuilder.autoSaveDelayMs)}
  }
  async function saveGuidedDraft(){
    if(cancelled||!state)return {ok:false,error:'Draft was cancelled.'};
    clearTimeout(saveTimer);
    if(savePromise)return savePromise;
    state.saveStatus='Saving';renderStatus();
    savePromise=root.quoteService.save(toQuote(),{mode:'Draft'}).then(result=>{
      if(!result?.ok)throw new Error(result?.error||'Unable to save draft.');
      const quote=result.quote||result.record;state.quoteId=quote?.id||state.quoteId;state.quoteNumber=quote?.quoteNumber||state.quoteNumber;state.dirty=false;state.updatedAt=quote?.updatedAt||now();state.saveStatus='Saved';render();return {ok:true,quote};
    }).catch(error=>{state.saveStatus='Error';state.warnings=[...new Set([...state.warnings,error.message])];render();return {ok:false,error:error.message}}).finally(()=>{savePromise=null});
    return savePromise;
  }
  async function createGuidedQuote(){cancelled=false;state=initialState();render();open();markDirty();return state}
  async function loadGuidedQuote(id){
    const clean=String(id||'');if(!/^[A-Za-z0-9._-]+$/.test(clean))throw new Error('Invalid quote ID.');
    const quote=await root.quoteService.getById(clean);if(!quote)throw new Error('Quote not found.');fromQuote(quote);render();return state;
  }
  async function resumeGuidedDraft(id){cancelled=false;await loadGuidedQuote(id);open();return state}
  function updateGuidedQuoteSection(section,value){if(!['customer','trailer','equipment','pricing','notes'].includes(section))throw new Error('Invalid guided quote section.');state[section]=clone(value);calculate();markDirty();render()}
  function goToGuidedStep(step){
    const target=safeStep(step),currentIndex=STEPS.indexOf(state.currentStep),targetIndex=STEPS.indexOf(target);
    if(targetIndex>currentIndex&&!validateStep(state.currentStep)){state.warnings=[`${LABELS[state.currentStep]} requires the highlighted information before continuing.`];render();return false}
    if(targetIndex>currentIndex&&!state.completedSteps.includes(state.currentStep))state.completedSteps.push(state.currentStep);
    state.currentStep=target;state.warnings=[];markDirty();render();return true;
  }
  async function cancelGuidedQuote(){
    clearTimeout(saveTimer);
    if(state?.quoteId&&state.dirty)await saveGuidedDraft();
    cancelled=true;
    close();root.navigateApp('quotes');return {ok:true};
  }
  function getGuidedQuoteSummary(){calculate();return {customer:[state.customer.firstName,state.customer.lastName].filter(Boolean).join(' ')||state.customer.businessName||'Not selected',trailer:state.trailer?.name||'Not selected',itemCount:state.equipment.reduce((n,x)=>n+Number(x.quantity||0),0),...state.pricing,draftStatus:state.saveStatus,warningCount:state.warnings.length}}
  function el(id){return document.getElementById(id)}
  function open(){el('guidedQuoteBuilder')?.classList.add('is-open')}
  function close(){el('guidedQuoteBuilder')?.classList.remove('is-open')}
  function renderStatus(){if(el('guidedSaveStatus'))el('guidedSaveStatus').textContent=state?.saveStatus||''}
  function renderSummary(){
    if(!state)return;const s=getGuidedQuoteSummary(),pairs={guidedSummaryCustomer:s.customer,guidedSummaryTrailer:s.trailer,guidedSummaryItems:String(s.itemCount),guidedSummarySubtotal:money(s.subtotal),guidedSummaryAdjustment:money(s.adjustment),guidedSummaryTotal:money(s.total),guidedSummaryStatus:s.draftStatus,guidedSummaryWarnings:String(s.warningCount)};
    Object.entries(pairs).forEach(([id,value])=>{if(el(id))el(id).textContent=value});
  }
  function renderCards(){
    const trailers=root.profileCatalogService.listTrailers(),trailerBox=el('guidedTrailerCards');
    trailerBox.replaceChildren(...trailers.map(item=>{const b=document.createElement('button');b.type='button';b.className=`guided-card${state.trailer?.id===item.id?' selected':''}`;b.dataset.trailerId=item.id;b.textContent=`${item.name} · ${item.length || ''} ft · ${money(item.basePrice)} — ${item.description||''}`;return b}));
    const equipment=root.profileCatalogService.listEquipment(),eqBox=el('guidedEquipmentList');eqBox.replaceChildren(...equipment.map(item=>{const row=document.createElement('label');row.className='guided-equipment-row';const check=document.createElement('input');check.type='checkbox';check.dataset.equipmentId=item.id;const selected=state.equipment.find(x=>x.id===item.id);check.checked=Boolean(selected);const name=document.createElement('span');name.textContent=`${item.name} (${money(item.unitPrice)})`;const qty=document.createElement('input');qty.type='number';qty.min='1';qty.max='99';qty.value=selected?.quantity||1;qty.dataset.quantityFor=item.id;qty.disabled=!selected;const total=document.createElement('strong');total.textContent=money((selected?.quantity||0)*item.unitPrice);row.append(check,name,qty,total);return row}));
  }
  function render(){
    if(!state)return;calculate();
    el('guidedQuoteNumber').textContent=state.quoteNumber||'New draft';renderStatus();
    document.querySelectorAll('[data-guided-step]').forEach(button=>{const step=button.dataset.guidedStep;button.classList.toggle('current',step===state.currentStep);button.classList.toggle('completed',state.completedSteps.includes(step));button.classList.toggle('error',step==='customer'&&!validateStep(step)&&STEPS.indexOf(state.currentStep)>0);button.setAttribute('aria-current',step===state.currentStep?'step':'false')});
    document.querySelectorAll('[data-guided-panel]').forEach(panel=>panel.classList.toggle('current',panel.dataset.guidedPanel===state.currentStep));
    const fields={guidedCustomerName:state.customer.firstName,guidedBusinessName:state.customer.businessName,guidedPhone:state.customer.phone,guidedEmail:state.customer.email,guidedNotes:state.notes};Object.entries(fields).forEach(([id,value])=>{if(el(id)&&document.activeElement!==el(id))el(id).value=value||''});
    renderCards();renderSummary();el('guidedWarning').textContent=state.warnings.join(' ');
    el('guidedBack').disabled=state.currentStep==='customer';el('guidedContinue').hidden=state.currentStep==='review';
    el('guidedPricing').textContent=`Trailer base ${money(state.pricing.trailerBase)} · Equipment ${money(state.pricing.equipmentSubtotal)} · Fees ${money(state.pricing.fees)} · Total ${money(state.pricing.total)}`;
    el('guidedReview').textContent=`${getGuidedQuoteSummary().customer} · ${getGuidedQuoteSummary().trailer} · ${getGuidedQuoteSummary().itemCount} item(s) · ${money(state.pricing.total)} · Draft`;
  }
  function onInput(event){
    const map={guidedCustomerName:'firstName',guidedBusinessName:'businessName',guidedPhone:'phone',guidedEmail:'email'};
    if(map[event.target.id]){state.customer[map[event.target.id]]=String(event.target.value);markDirty();renderSummary()}
    if(event.target.id==='guidedNotes'){state.notes=String(event.target.value);markDirty()}
    if(event.target.dataset.quantityFor){const item=state.equipment.find(x=>x.id===event.target.dataset.quantityFor);if(item){item.quantity=Math.min(99,Math.max(1,Number(event.target.value)||1));calculate();markDirty();render()}}
  }
  function onClick(event){
    const button=event.target.closest('button');if(!button)return;
    if(button.dataset.guidedStep)goToGuidedStep(button.dataset.guidedStep);
    if(button.dataset.trailerId){state.trailer=root.profileCatalogService.getTrailerById(button.dataset.trailerId);markDirty();render()}
    if(button.id==='guidedBack')goToGuidedStep(STEPS[Math.max(0,STEPS.indexOf(state.currentStep)-1)]);
    if(button.id==='guidedContinue')goToGuidedStep(STEPS[Math.min(4,STEPS.indexOf(state.currentStep)+1)]);
    if(button.id==='guidedSave'||button.id==='guidedSaveDraft'||button.id==='guidedReviewSave')saveGuidedDraft();
    if(button.id==='guidedExit')cancelGuidedQuote();
    if(button.id==='guidedAdvanced'){saveGuidedDraft().then(()=>{close();root.currentEditingQuoteId=state.quoteId;root.showQuoteBuilder();if(!root.activeBranch)root.pickBranch(root.COMPANY_BRANCH_CODE)})}
    if(button.id==='guidedReturnEdit')goToGuidedStep('customer');
  }
  function onChange(event){
    if(event.target.dataset.equipmentId){const item=root.profileCatalogService.getEquipmentById(event.target.dataset.equipmentId);state.equipment=event.target.checked?[...state.equipment,{id:item.id,name:item.name,sku:item.sku,unitPrice:Math.max(0,Number(item.unitPrice)||0),quantity:1,categoryId:item.categoryId}]:state.equipment.filter(x=>x.id!==item.id);calculate();markDirty();render()}
  }
  function build(){
    const host=document.createElement('section');host.id='guidedQuoteBuilder';host.className='guided-builder';host.setAttribute('aria-label','Guided Quote Builder');
    host.innerHTML=`<header class="guided-header"><div><h1 class="guided-title">New Quote</h1><div class="guided-header-meta"><span id="guidedQuoteNumber">New draft</span> · Draft</div></div><span id="guidedSaveStatus" class="guided-save-state">Saved</span><div class="guided-spacer"></div><button class="button button--primary" id="guidedSave" type="button">Save</button><button class="button button--outline" id="guidedExit" type="button">Exit</button></header><nav class="guided-progress" aria-label="Quote progress">${STEPS.map(s=>`<button type="button" class="guided-step" data-guided-step="${s}">${LABELS[s]}</button>`).join('')}</nav><div class="guided-layout"><main class="guided-main"><div id="guidedWarning" class="guided-warning" role="alert"></div><section class="guided-panel" data-guided-panel="customer"><h2>Customer</h2><p>Select an existing customer or capture the essentials.</p><div class="guided-field"><label for="guidedExistingCustomer">Existing customer</label><select id="guidedExistingCustomer"><option value="">Create new customer</option></select></div><div class="guided-field"><label for="guidedCustomerName">Customer Name *</label><input id="guidedCustomerName" autocomplete="name"></div><div class="guided-field"><label for="guidedBusinessName">Business Name</label><input id="guidedBusinessName"></div><div class="guided-field"><label for="guidedPhone">Phone</label><input id="guidedPhone" inputmode="tel"></div><div class="guided-field"><label for="guidedEmail">Email</label><input id="guidedEmail" type="email"></div></section><section class="guided-panel" data-guided-panel="trailer"><h2>Trailer</h2><p>Choose a model from this profile's catalog.</p><div id="guidedTrailerCards" class="guided-cards"></div></section><section class="guided-panel" data-guided-panel="equipment"><h2>Equipment</h2><p>Choose basic equipment and quantities.</p><div id="guidedEquipmentList"></div></section><section class="guided-panel" data-guided-panel="pricing"><h2>Pricing</h2><p id="guidedPricing"></p><p>Adjustments use the existing pricing rules and are unavailable in this foundation phase.</p></section><section class="guided-panel" data-guided-panel="review"><h2>Review</h2><p id="guidedReview"></p><div class="guided-field"><label for="guidedNotes">Notes</label><textarea id="guidedNotes"></textarea></div><button class="button button--primary" id="guidedReviewSave" type="button">Save Draft</button> <button class="button button--outline" id="guidedAdvanced" type="button">Open Advanced Builder</button> <button class="button button--ghost" id="guidedReturnEdit" type="button">Return to Edit</button></section></main><aside class="guided-summary"><h2>Quote Summary</h2><dl><dt>Customer</dt><dd id="guidedSummaryCustomer"></dd><dt>Trailer</dt><dd id="guidedSummaryTrailer"></dd><dt>Item count</dt><dd id="guidedSummaryItems"></dd><dt>Subtotal</dt><dd id="guidedSummarySubtotal"></dd><dt>Adjustment</dt><dd id="guidedSummaryAdjustment"></dd><dt>Total</dt><dd id="guidedSummaryTotal"></dd><dt>Draft status</dt><dd id="guidedSummaryStatus"></dd><dt>Warnings</dt><dd id="guidedSummaryWarnings"></dd></dl></aside></div><footer class="guided-nav"><button class="button button--outline" id="guidedBack" type="button">Back</button><button class="button button--ghost" id="guidedSaveDraft" type="button">Save Draft</button><button class="button button--primary" id="guidedContinue" type="button">Continue</button></footer>`;
    document.body.appendChild(host);host.addEventListener('click',onClick);host.addEventListener('input',onInput);host.addEventListener('change',onChange);
  }
  async function initialize(){
    if(initialized)return; if(!root.appProfile?.quoteBuilder?.guidedMode) return;
    build();initialized=true;
    const select=el('guidedExistingCustomer'),customers=await root.customerService.list();customers.forEach(c=>{const option=document.createElement('option');option.value=c.id;option.textContent=c.displayName||c.businessName||'Unnamed customer';select.appendChild(option)});
    select.addEventListener('change',async()=>{if(!select.value)return;const customer=await root.customerService.getById(select.value);if(customer)updateGuidedQuoteSection('customer',customer)});
  }
  root.guidedQuoteBuilder=Object.freeze({initialize,createGuidedQuote,loadGuidedQuote,updateGuidedQuoteSection,goToGuidedStep,saveGuidedDraft,resumeGuidedDraft,cancelGuidedQuote,getGuidedQuoteSummary,getState:()=>clone(state),steps:STEPS});
})(window);
