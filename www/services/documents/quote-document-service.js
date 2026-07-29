(function(root){
  'use strict';
  const SUPPORTED_SCHEMA=1,diagnostics=[];
  const clone=value=>value==null?value:JSON.parse(JSON.stringify(value));
  const esc=value=>String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
  const num=value=>{const n=Number(value);return Number.isFinite(n)?n:0};
  const basename=value=>String(value||'').split(/[\\/]/).pop();
  function config(){
    const profile=root.appProfile,documents=profile?.documents;
    if(!profile||!documents)throw new Error('document_profile_missing');
    if(documents.quoteDocument.documentSchemaVersion!==SUPPORTED_SCHEMA||documents.terms.documentSchemaVersion!==SUPPORTED_SCHEMA||documents.printTheme.schemaVersion!==SUPPORTED_SCHEMA)throw new Error('unsupported_document_schema');
    if(/https?:|data:|javascript:/i.test(JSON.stringify(documents)))throw new Error('unsafe_document_config');
    return {profile,documents};
  }
  function getQuoteSnapshots(quote){
    const domain=quote.domainModel||quote;
    const customer=domain.customer?.customerSnapshot||quote.customer||domain.customer||{};
    const trailer=domain.trailer?.catalogItemSnapshot||quote.trailerConfiguration?.catalogItemSnapshot||quote.trailerConfiguration||{};
    const domainLines=Array.isArray(domain.lineItems)?domain.lineItems:[];
    const legacyLines=[...(quote.equipment||[]),...(quote.additionalFeatures||[])];
    const lines=(domainLines.length?domainLines:legacyLines).map((item,index)=>({
      line:index+1,id:item.id||null,sku:item.sku||item.catalogItemSnapshot?.sku||null,
      description:item.description||item.name||item.catalogItemSnapshot?.description||item.catalogItemSnapshot?.name||'',
      quantity:num(item.quantity??item.qty??1),unitPrice:num(item.unitPrice??item.price??item.catalogItemSnapshot?.unitPrice),
      subtotal:num(item.subtotal??item.lineTotal??(num(item.quantity??item.qty??1)*num(item.unitPrice??item.price??item.catalogItemSnapshot?.unitPrice))),
      catalogVersion:item.catalogVersion||item.catalogItemSnapshot?.catalogVersion||null
    }));
    const adjustments=domain.adjustments||{};
    return {domain,customer,trailer,lines,fees:clone(adjustments.fees||quote.fees||[]),discounts:clone(adjustments.discounts||quote.discounts||[]),taxes:clone(adjustments.taxes||quote.taxes||[])};
  }
  async function buildQuoteDocumentModel(quoteId){
    if(!quoteId)throw new Error('quote_id_required');
    const quote=await root.quoteService.getById(quoteId);if(!quote)throw new Error('quote_not_found');
    const {profile,documents}=config(),snap=getQuoteSnapshots(quote),domain=snap.domain;
    if(quote.metadata?.sourceProfileId&&quote.metadata.sourceProfileId!==profile.profileId)throw new Error('quote_profile_mismatch');
    const rawTotals=domain.totals||quote.calculationBreakdown||{};
    const branch=quote.branch&&typeof quote.branch==='object'?quote.branch:(profile.contact.branches||[]).find(x=>x.code===quote.branch)||(profile.contact.branches||[])[0]||{};
    const model={
      documentSchemaVersion:1,templateVersion:documents.quoteDocument.templateVersion,termsVersion:documents.terms.termsVersion,
      brandingVersion:profile.branding.brandingVersion||'1.0.0',catalogVersion:domain.catalogVersion||snap.trailer.catalogVersion||quote.catalogVersion||null,
      sourceProfileId:profile.profileId,profileId:profile.profileId,appIdentifier:profile.appIdentifier,
      quoteId:quote.id,quoteNumber:quote.quoteNumber,revision:num(domain.revision||quote.revision||1),status:quote.status||domain.status||'Draft',
      createdAt:quote.createdAt||domain.timestamps?.createdAt||null,expirationDate:quote.expirationDate||domain.expirationDate||null,
      customer:clone(snap.customer),seller:quote.seller||domain.seller?.name||'',branch:{...clone(branch),mapsUrl:undefined,website:undefined},trailer:clone(snap.trailer),
      lineItems:snap.lines,features:clone(quote.additionalFeatures||[]),fees:snap.fees,discounts:snap.discounts,taxes:snap.taxes,
      subtotal:num(rawTotals.subtotal??rawTotals.grossSubtotal??quote.calculationBreakdown?.taxableSubtotal),calculatedTotal:num(rawTotals.calculatedTotal??rawTotals.finalTotal??quote.finalTotal),commercialAdjustment:num(rawTotals.commercialAdjustment??quote.metadata?.commercialAdjustment?.cents/100),adjustmentReason:quote.metadata?.commercialAdjustment?.reason||'',total:num(rawTotals.grandTotal??rawTotals.finalTotal??quote.finalTotal),
      downPayment:num(rawTotals.downPayment??quote.downPayment),financedAmount:num(rawTotals.financedAmount??rawTotals.balance??quote.remainingBalance),
      notes:quote.notes||domain.notes?.customer||'',terms:clone(quote.termsAndConditions?.length?quote.termsAndConditions:documents.terms.items),
      warranty:documents.quoteDocument.showWarranty?clone(documents.terms.warranty):[],termsProvisional:documents.terms.provisional===true,
      branding:{companyName:profile.branding.companyDisplayName,tagline:profile.branding.tagline,logo:`generated/brand-assets/${basename(profile.branding.logo||'assets/logo.png')}`,contact:{...clone(profile.contact),website:undefined,branches:(profile.contact.branches||[]).map(item=>({...clone(item),website:undefined,mapsUrl:undefined}))}},
      document:clone(documents.quoteDocument),theme:clone(documents.printTheme)
    };
    validateQuoteDocumentModel(model);diagnostics.push({code:'model_built',profileId:model.profileId,quoteNumber:model.quoteNumber,timestamp:new Date().toISOString()});return Object.freeze(model);
  }
  function validateQuoteDocumentModel(model){
    const errors=[];if(!model||model.documentSchemaVersion!==SUPPORTED_SCHEMA)errors.push('unsupported_document_schema');
    for(const key of ['profileId','appIdentifier','quoteId','quoteNumber'])if(!model?.[key])errors.push(`missing_${key}`);
    for(const key of ['subtotal','total','downPayment','financedAmount'])if(!Number.isFinite(model?.[key]))errors.push(`invalid_${key}`);
    if(!Array.isArray(model?.lineItems)||!Array.isArray(model?.terms))errors.push('invalid_collections');
    if(/^(?:https?:|data:|javascript:)/i.test(model?.branding?.logo||''))errors.push('unsafe_logo');
    if(errors.length)throw new Error(errors.join(';'));return true;
  }
  function safeFilenamePart(value){return String(value||'').normalize('NFKC').replace(/[\x00-\x1f<>:"/\\|?*]+/g,' ').replace(/\s+/g,' ').trim().replace(/[. ]+$/,'').replace(/\s/g,'-').slice(0,80)||'Quote'}
  function generateQuoteFilename(quote){
    const {profile,documents}=config(),customer=quote.customer?.customerSnapshot||quote.customer||{},name=[customer.firstName,customer.lastName].filter(Boolean).join(' ')||customer.businessName||'Customer';
    const values={quoteNumber:safeFilenamePart(quote.quoteNumber||profile.quotePrefix),customerName:safeFilenamePart(name),profileId:safeFilenamePart(profile.profileId)};
    let filename=documents.quoteDocument.filenamePattern.replace(/\{(quoteNumber|customerName|profileId)\}/g,(_,key)=>values[key]);
    filename=safeFilenamePart(filename.replace(/\.pdf$/i,''))+'.pdf';return filename.slice(0,120);
  }
  const money=(model,value)=>new Intl.NumberFormat(model.document.locale||'en-US',{style:'currency',currency:model.document.currency||'USD',minimumFractionDigits:2}).format(num(value));
  const date=(model,value)=>value?new Intl.DateTimeFormat(model.document.locale||'en-US',model.document.dateFormat).format(new Date(value)):'—';
  function renderQuoteDocument(model){
    validateQuoteDocumentModel(model);const d=model.document,t=model.theme,contact=model.branding.contact||{},customer=model.customer||{};
    const rows=[{description:model.trailer.name||model.trailer.title||'Trailer',sku:model.trailer.sku,quantity:1,unitPrice:model.trailer.unitPrice||model.trailer.basePrice||0,subtotal:model.trailer.subtotal||model.trailer.unitPrice||model.trailer.basePrice||0},...model.lineItems];
    const contactBits=[];if(d.showPhone&&contact.phone)contactBits.push(contact.phone);if(d.showEmail&&contact.email)contactBits.push(contact.email);if(d.showAddress&&contact.address)contactBits.push(contact.address);
    const branchBits=[model.branch?.name,model.branch?.city,model.branch?.state].filter(Boolean);
    const adjustmentRows=[...model.fees.map(x=>['Fee',x.description||x.name,num(x.amount??x.subtotal??x.value)]),...(d.showDiscounts?model.discounts.map(x=>['Discount',x.description||x.name||'Discount',-Math.abs(num(x.amount??x.subtotal??x.value))]):[]),...(d.showTaxes?(Array.isArray(model.taxes)?model.taxes:[]).map(x=>['Tax',x.description||x.name||'Tax',num(x.amount??x.subtotal??x.value)]):[]),...(model.commercialAdjustment?[['Adjustment',model.adjustmentReason?`Commercial adjustment — ${model.adjustmentReason}`:'Commercial adjustment',model.commercialAdjustment]]:[])];
    return `<!DOCTYPE html><html lang="${esc(d.locale)}"><head><meta charset="UTF-8"><title>${esc(model.quoteNumber)} — ${esc(model.branding.companyName)}</title><style>
@page{size:${esc(d.pageSize)} portrait;margin:${esc(d.margins.top)} ${esc(d.margins.right)} ${esc(d.margins.bottom)} ${esc(d.margins.left)}}*{box-sizing:border-box}body{margin:0;background:#fff;color:${esc(t.text)};font:${esc(t.baseFontSize)}/${1.45} ${esc(t.fontFamily)}}header{display:flex;justify-content:space-between;gap:24px;border-bottom:3px solid ${esc(t.primary)};padding-bottom:12px}header img{max-width:180px;max-height:64px;object-fit:contain}.company{text-align:right}.muted{color:${esc(t.muted)}}h1{color:${esc(t.primary)};margin:18px 0 4px;font-size:24px}h2{font-size:13px;color:${esc(t.primary)};margin:18px 0 7px;border-bottom:1px solid ${esc(t.border)};padding-bottom:4px}.grid{display:grid;grid-template-columns:1fr 1fr;gap:16px}.card{border:1px solid ${esc(t.border)};padding:10px;break-inside:avoid}table{width:100%;border-collapse:collapse;font-size:9pt}thead{display:table-header-group;background:${esc(t.tableHeader)}}th,td{padding:7px;border-bottom:1px solid ${esc(t.border)};text-align:left;vertical-align:top}tr{break-inside:avoid}th.num,td.num{text-align:right}.totals{margin-left:auto;width:48%;break-inside:avoid}.grand{font-weight:700;font-size:12pt;color:${esc(t.primary)}}section{break-inside:auto}.terms{font-size:8.5pt}.footer{position:fixed;bottom:0;left:0;right:0;border-top:1px solid ${esc(t.border)};padding-top:5px;text-align:center;font-size:8pt;color:${esc(t.muted)}}@media print{body{background:#fff!important}.no-print{display:none!important}}</style></head><body>
<header><img src="${esc(model.branding.logo)}" alt="${esc(model.branding.companyName)} logo"><div class="company"><strong>${esc(model.branding.companyName)}</strong>${d.showTagline?`<div>${esc(model.branding.tagline)}</div>`:''}${branchBits.length?`<div>${branchBits.map(esc).join(', ')}</div>`:''}<div class="muted">${contactBits.map(esc).join(' · ')}</div></div></header>
<h1>${esc(d.documentTitle)}</h1><div class="muted">${esc(d.documentSubtitle)}</div>
<div class="grid"><div class="card"><strong>Quote ${esc(model.quoteNumber)}</strong>${d.showQuoteStatus?`<div>Status: ${esc(model.status)}</div>`:''}${d.showRevision?`<div>Revision: ${esc(model.revision)}</div>`:''}<div>Created: ${esc(date(model,model.createdAt))}</div>${d.showExpiration?`<div>Expires: ${esc(date(model,model.expirationDate))}</div>`:''}</div>
<div class="card"><strong>Customer</strong><div>${esc([customer.firstName,customer.lastName].filter(Boolean).join(' ')||customer.businessName||'—')}</div><div>${esc(customer.businessName||'')}</div><div>${esc(customer.email||'')}</div><div>${esc(customer.phone||'')}</div></div></div>
<section><h2>Project summary</h2><div>${esc(model.trailer.name||model.trailer.title||'Configured trailer')}</div>${d.showSalesRepresentative&&model.seller?`<div>Sales representative: ${esc(model.seller)}</div>`:''}</section>
<section><h2>Trailer and equipment</h2><table><thead><tr>${d.showSku?'<th>SKU</th>':''}<th>Description</th><th class="num">Qty</th><th class="num">Unit price</th><th class="num">Amount</th></tr></thead><tbody>${rows.map(row=>`<tr>${d.showSku?`<td>${esc(row.sku||'—')}</td>`:''}<td>${esc(row.description||'')}</td><td class="num">${esc(row.quantity)}</td><td class="num">${esc(money(model,row.unitPrice))}</td><td class="num">${esc(money(model,row.subtotal))}</td></tr>`).join('')}</tbody></table></section>
<section><h2>Financial summary</h2><table class="totals"><tbody><tr><td>Subtotal</td><td class="num">${esc(money(model,model.subtotal))}</td></tr>${adjustmentRows.map(x=>`<tr><td>${esc(x[1])}</td><td class="num">${esc(money(model,x[2]))}</td></tr>`).join('')}<tr class="grand"><td>Total</td><td class="num">${esc(money(model,model.total))}</td></tr><tr><td>Down payment</td><td class="num">${esc(money(model,model.downPayment))}</td></tr>${d.showFinancing?`<tr><td>Financed / remaining amount</td><td class="num">${esc(money(model,model.financedAmount))}</td></tr>`:''}</tbody></table></section>
${model.notes?`<section><h2>Notes</h2><div>${esc(model.notes)}</div></section>`:''}${d.showTerms?`<section class="terms"><h2>Terms${model.termsProvisional?' — Provisional':''}</h2>${model.terms.map((term,i)=>`<p><strong>${i+1}. ${esc(term.title||'Term')}</strong><br>${esc(term.text||term)}</p>`).join('')}</section>`:''}
<div class="footer">${esc(d.footerText||model.branding.companyName)} · ${esc(model.quoteNumber)}</div></body></html>`;
  }
  async function printQuote(quoteId){const model=await buildQuoteDocumentModel(quoteId),html=renderQuoteDocument(model),win=root.open('','_blank','noopener,noreferrer');if(!win)throw new Error('print_window_blocked');win.document.open();win.document.write(html);win.document.close();win.addEventListener('load',()=>{win.focus();win.print()},{once:true});diagnostics.push({code:'print_opened',profileId:model.profileId,quoteNumber:model.quoteNumber,timestamp:new Date().toISOString()});return {ok:true,model,filename:generateQuoteFilename(model),nativePdf:false}}
  async function exportQuotePdf(quoteId){const result=await printQuote(quoteId);return {...result,method:'windows-print-to-pdf',limitation:'Choose Microsoft Print to PDF and confirm a non-existing destination filename.'}}
  function getDocumentDiagnostics(){return clone(diagnostics)}
  const api=Object.freeze({buildQuoteDocumentModel,validateQuoteDocumentModel,renderQuoteDocument,printQuote,exportQuotePdf,generateQuoteFilename,getDocumentDiagnostics,safeFilenamePart});
  root.quoteDocumentService=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof window!=='undefined'?window:globalThis);
