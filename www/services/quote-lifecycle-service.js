(function quoteLifecycleModule(root) {
  'use strict';
  const STATUSES=Object.freeze(['draft','ready','sent','accepted','rejected','expired','archived']);
  const transitions=Object.freeze({
    draft:['ready','archived'],ready:['draft','sent','archived'],sent:['accepted','rejected','expired','archived'],
    accepted:['archived'],rejected:['draft','archived'],expired:['draft','archived'],archived:['draft']
  });
  const clone=value=>JSON.parse(JSON.stringify(value??null));
  const uid=prefix=>`${prefix}-${root.crypto?.randomUUID?.()||`${Date.now()}-${Math.random().toString(36).slice(2)}`}`;
  const normalizeStatus=value=>String(value||'draft').toLowerCase();
  const stable=value=>JSON.stringify(value,Object.keys(value||{}).sort());
  async function sha256(value){
    const bytes=new TextEncoder().encode(typeof value==='string'?value:JSON.stringify(value));
    const digest=await root.crypto.subtle.digest('SHA-256',bytes);
    return [...new Uint8Array(digest)].map(x=>x.toString(16).padStart(2,'0')).join('');
  }
  function blockers(quote){
    const result=[];
    if(!quote?.customer?.firstName&&!quote?.customer?.businessName)result.push({level:'blocking',code:'customer_missing',message:'Select a customer before marking this quote ready.'});
    if(!quote?.trailerConfiguration?.id&&!quote?.trailerConfiguration?.catalogItemId)result.push({level:'blocking',code:'trailer_missing',message:'Select a trailer before marking this quote ready.'});
    const pricing=quote?.metadata?.guidedState?.pricing;
    for(const item of quote?.equipment||[])if(item.priceStatus==='missing'||item.unitPrice==null)result.push({level:'blocking',code:'price_missing',itemId:item.catalogItemId||item.id,message:'Review the missing price before sending.'});
    for(const warning of quote?.metadata?.guidedState?.warnings||[])result.push({level:'warning',code:'quote_warning',message:String(warning)});
    if(pricing?.priceStatus==='provisional')result.push({level:'review',code:'provisional_price',message:'This quote has a provisional price.'});
    return result;
  }
  function canTransition(quote,next){
    const from=normalizeStatus(quote?.commercialStatus||quote?.status),to=normalizeStatus(next);
    if(!STATUSES.includes(to))return {ok:false,message:'Choose a valid commercial status.'};
    if(!(transitions[from]||[]).includes(to))return {ok:false,message:`A ${from} quote cannot move directly to ${to}.`};
    const issues=blockers(quote);if(['ready','sent'].includes(to)&&issues.some(x=>x.level==='blocking'))return {ok:false,message:'Review the blocking items before continuing.',issues};
    return {ok:true,issues};
  }
  function publicDocumentContent(model){
    const forbiddenKeys=new Set(['acquisitioncost','supplierprice','marketreference','markup','margin','technicaldataprovenance','provenance','correlationid','localpath']);
    const internalKeys=new Set(['quoteid','appidentifier','sourceprofileid','profileid','catalogversion']);
    const visit=(value,key='',path=key)=>{
      const normalized=String(key).replace(/[^a-z]/gi,'').toLowerCase();
      if(forbiddenKeys.has(normalized))throw new Error(`Client document contains private or internal information at ${path}.`);
      if(internalKeys.has(normalized))return undefined;
      if(typeof value==='string'&&(/https?:\/\//i.test(value)||/^(?:file:|[A-Z]:\\Users\\)/i.test(value)))throw new Error(`Client document contains private or internal information at ${path}.`);
      if(Array.isArray(value))return value.map((item,index)=>visit(item,key,`${path}[${index}]`)).filter(item=>item!==undefined);
      if(value&&typeof value==='object'){const out={};for(const [name,item] of Object.entries(value)){if(name==='id')continue;const clean=visit(item,name,path?`${path}.${name}`:name);if(clean!==undefined)out[name]=clean}return out}
      return value;
    };
    return visit(clone(model));
  }
  async function sentSnapshot(quote,documentModel,language){
    const content=publicDocumentContent(documentModel),createdAt=new Date().toISOString();
    return Object.freeze({snapshotId:uid('sent-document'),quoteId:quote.id,quoteNumber:quote.quoteNumber,total:Number(documentModel.total)||0,sentAt:createdAt,language:language||quote.customer?.preferredLanguage||'English',documentVersion:documentModel.templateVersion||'1',content,contentHash:await sha256(content)});
  }
  async function changeStatus(quote,next,options={}){
    const gate=canTransition(quote,next);if(!gate.ok)return gate;
    const status=normalizeStatus(next),patch={commercialStatus:status,status:status[0].toUpperCase()+status.slice(1),statusHistory:[...(quote.statusHistory||[]),{from:normalizeStatus(quote.commercialStatus||quote.status),to:status,at:new Date().toISOString(),reason:String(options.reason||'')}]};
    if(status==='sent'){
      if(!options.documentModel)return {ok:false,message:'Generate the client document before marking this quote sent.'};
      patch.sentSnapshots=[...(quote.sentSnapshots||[]),await sentSnapshot(quote,options.documentModel,options.language)];
    }
    return {ok:true,quote:{...clone(quote),...patch}};
  }
  function duplicate(quote,{keepCustomer=true,newId=uid('quote'),newQuoteNumber}={}){
    if(!newQuoteNumber)throw new Error('A new quote number is required.');
    const copy=clone(quote),timestamp=new Date().toISOString();
    return {...copy,id:newId,quoteNumber:newQuoteNumber,status:'Draft',commercialStatus:'draft',revisionNumber:1,previousRevisionId:null,revisionReason:null,
      quoteSeriesId:uid('quote-series'),sentSnapshots:[],statusHistory:[],customer:keepCustomer?copy.customer:{},customerId:keepCustomer?copy.customerId:null,
      equipment:(copy.equipment||[]).map(item=>({...item,id:uid('quote-item'),priceSnapshot:clone(item.priceSnapshot||{unitPrice:item.unitPrice,priceStatus:item.priceStatus})})),
      createdAt:timestamp,updatedAt:timestamp};
  }
  function createRevision(quote,reason,{newId=uid('quote')}={}){
    if(!String(reason||'').trim())throw new Error('A revision reason is required.');
    const revision=clone(quote),number=Math.max(1,Number(quote.revisionNumber||quote.revision||1))+1;
    return {...revision,id:newId,status:'Draft',commercialStatus:'draft',quoteSeriesId:quote.quoteSeriesId||quote.id,revisionNumber:number,
      previousRevisionId:quote.id,revisionReason:String(reason).trim(),sentSnapshots:clone(quote.sentSnapshots||[]),createdAt:new Date().toISOString(),updatedAt:new Date().toISOString()};
  }
  function search(quotes,{query='',status='all',includeArchived=false}={}){
    const needle=String(query).trim().toLowerCase();
    return (quotes||[]).filter(q=>(includeArchived||normalizeStatus(q.commercialStatus||q.status)!=='archived')&&(status==='all'||normalizeStatus(q.commercialStatus||q.status)===normalizeStatus(status))&&
      (!needle||[q.quoteNumber,q.customer?.firstName,q.customer?.lastName,q.customer?.businessName,q.businessConcept?.name].some(v=>String(v||'').toLowerCase().includes(needle))))
      .sort((a,b)=>String(b.updatedAt||'').localeCompare(String(a.updatedAt||'')));
  }
  root.quoteLifecycleService=Object.freeze({STATUSES,transitions,blockers,canTransition,changeStatus,duplicate,createRevision,search,sentSnapshot,publicDocumentContent,sha256,stable});
  if(typeof module!=='undefined'&&module.exports)module.exports=root.quoteLifecycleService;
})(typeof window!=='undefined'?window:globalThis);
