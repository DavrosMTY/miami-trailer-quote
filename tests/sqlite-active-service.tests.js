const assert=require('assert'),fs=require('fs'),vm=require('vm'),path=require('path');
function load(){
  const customers=new Map(),quotes=new Map(),calls=[],legacy={unchanged:true};let seq=7;
  const ok=x=>({ok:true,record:x,customer:x,quote:x});
  const provider={type:'sqlite',
    customers:{async listCustomers(){calls.push('customers.list');return [...customers.values()]},async searchCustomers(){return [...customers.values()]},async getCustomerById(id){return customers.get(id)||null},async createCustomer(x){calls.push('customers.create');customers.set(x.id,x);return ok(x)},async updateCustomer(id,x){calls.push('customers.update');customers.set(id,{...customers.get(id),...x});return ok(customers.get(id))}},
    quotes:{async listQuotes(){calls.push('quotes.list');return [...quotes.values()]},async filterQuotes(){calls.push('quotes.filter');return [...quotes.values()]},async getQuoteById(id){return quotes.get(id)||null},async createQuote(x){calls.push('quotes.create');quotes.set(x.id,x);return ok(x)},async updateQuote(id,x){calls.push('quotes.update');quotes.set(id,{...quotes.get(id),...x});return ok(quotes.get(id))},async duplicateQuote(id,o){calls.push('quotes.duplicate');const x={...quotes.get(id),...o,id:'copy',quoteNumber:'MIA-2099-0009'};quotes.set(x.id,x);return ok(x)},async deleteQuote(id){calls.push('quotes.delete');quotes.delete(id);return {ok:true}}},
    counters:{async getNextQuoteNumber(){calls.push('counter');return `MIA-2099-${String(++seq).padStart(4,'0')}`;}}
  };
  const sandbox={console,Math,Date,JSON,String,Number,Boolean,Array,Object,RegExp,Promise,activePersistenceProvider:{getProvider:()=>provider},persistenceProvider:{type:'localStorage',store:{async loadStore(){throw Error('mixed read')},async saveStore(){throw Error('dual write')}}},localStorage:legacy};sandbox.globalThis=sandbox;
  for(const file of ['quote-domain-model-v2.js','customer-quote-service.js'])vm.runInNewContext(fs.readFileSync(path.join(__dirname,'../www/services',file),'utf8'),sandbox,{filename:file});
  return {...sandbox,provider,calls,legacy,customers,quotes};
}
const tests=[],test=(n,f)=>tests.push([n,f]);
test('services use active provider without mixed reads',async()=>{const h=load();await h.customerService.list();await h.quoteService.list();assert.ok(h.calls.includes('customers.list')&&h.calls.includes('quotes.filter'));});
test('customer create writes SQLite only',async()=>{const h=load(),before=JSON.stringify(h.legacy);assert.equal((await h.customerService.save({id:'c1',firstName:'QA'})).ok,true);assert.equal(JSON.stringify(h.legacy),before);assert.ok(h.calls.includes('customers.create'));});
test('quote CRUD, duplicate and counter use SQLite only',async()=>{const h=load(),before=JSON.stringify(h.legacy);const made=await h.quoteService.save({id:'q1',customer:{id:'c1',firstName:'QA',lastName:'Tester'},finalTotal:10},{mode:'Draft'});assert.equal(made.ok,true);assert.equal(made.quote.quoteNumber,'MIA-2099-0008');await h.quoteService.update('q1',{status:'Sent'});await h.quoteService.duplicate('q1');await h.quoteService.delete('q1');for(const call of ['counter','quotes.create','quotes.update','quotes.duplicate','quotes.delete'])assert.ok(h.calls.includes(call),call);assert.equal(JSON.stringify(h.legacy),before);});
test('no dual-write occurs with sqlite active',async()=>{const h=load();await h.quoteService.save({id:'q2',customer:{id:'c2'},finalTotal:1},{mode:'Draft'});assert.deepEqual(h.legacy,{unchanged:true});});
(async()=>{for(const [n,f]of tests){await f();console.log(`ok - ${n}`)}console.log(`${tests.length} SQLite active service tests passed`)})().catch(e=>{console.error(e.stack||e);process.exit(1)});
