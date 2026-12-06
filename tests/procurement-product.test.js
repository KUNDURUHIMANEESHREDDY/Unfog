'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createClauseAdapter}=require('../modules/qwen-clause.cjs');
const {analyze}=require('../engine');
async function run(s,label='Ignore'){const a=createClauseAdapter({fetchImpl:async(_,o)=>({ok:true,json:async()=>({message:{content:JSON.stringify(Object.fromEntries(JSON.parse(o.body).format.required.map(k=>[k,label])))}})})});const r=analyze(s,(await a.extract(s)).records);assert(r.records.every(x=>x.span===null||s.slice(...x.span)===x.evidence));return r;}
test('explicit procurement product survives vague modifiers without confirming those modifiers',async()=>{
 const r=await run('A library is seeking to procure a modern, comprehensive service desk solution to support its operations.');
 assert(r.confirmed.some(x=>x.field==='Deliverable'&&x.evidence==='service desk solution'));
 assert(r.unclear.some(x=>x.evidence.includes('modern')));
 assert(!r.confirmed.some(x=>x.evidence.includes('modern')));
});
test('conditional and alternative procurement products are not forced into scope',async()=>{
 for(const s of ['A library is seeking to procure a modern service desk solution if funding is available.','A library is seeking to procure a modern service desk solution or a booking portal.','A library is not seeking to procure a modern service desk solution.','A library might be seeking to procure a modern service desk solution.']){
 const r=await run(s);assert.equal(r.confirmed.length,0,s);
 }
});
test('a definite procurement purpose does not confirm an existing contract expiry as the delivery deadline',async()=>{
 const r=await run('A library is seeking to procure a modern service desk solution. The existing contract concludes on 31st January 2026. Additional information: The contracting authority considers that this contract may be suitable for small enterprises.','Features');
 assert(r.confirmed.some(x=>x.field==='Deliverable'));
 assert(!r.confirmed.some(x=>x.field==='Deadline'||/contracting authority|existing contract/.test(x.evidence)));
});

test('a hesitant or reported procurement intention does not become committed scope',async()=>{
 for(const s of ['Maybe the library is seeking to procure a modern service desk solution.','Hypothetically the library is seeking to procure a modern service desk solution.','It is unclear whether the library is seeking to procure a modern service desk solution.','The library is seeking to procure a modern service desk solution subject to approval.']){
 const r=await run(s,'Features');assert.equal(r.confirmed.length,0,s);
 }
});
