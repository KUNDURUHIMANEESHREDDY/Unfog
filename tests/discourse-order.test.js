'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createClauseAdapter}=require('../modules/qwen-clause.cjs'),{analyze}=require('../engine.js'),{assess}=require('../modules/scopeguard.cjs');
async function run(source,label='Features'){
 const a=createClauseAdapter({fetchImpl:async(_,o)=>({ok:true,json:async()=>({message:{content:JSON.stringify(Object.fromEntries(JSON.parse(o.body).format.required.map(k=>[k,label])))}})})});
 const r=analyze(source,(await a.extract(source)).records);
 for(const x of r.records)if(x.span)assert.equal(source.slice(...x.span),x.evidence);
 assert.equal(assess(r,{projectId:'discourse-test',history:[],limit:64}).approvalAutomation,'locked');return r;
}
const state=(r,s)=>{const h=r.records.filter(x=>x.evidence===s);return h.some(x=>x.status==='confirmed')?'confirmed':h.some(x=>x.status==='unclear')?'unclear':'context';};
for(const s of ['The routing milestone precedes this checkpoint milestone.','The indexing phase follows the ingestion phase.','The design milestone preceded the review milestone.'])test('descriptive ordering: '+s,async()=>assert.equal(state(await run(s),s),'context'));
for(const s of ['The routing milestone must precede the checkpoint milestone.','The indexing phase shall follow the ingestion phase.','The service must store the waiting checkpoint before emitting a resumable receipt.','If saving fails, the service must report an error and omit the resume target.','When storage fails, the worker shall return an error and suppress the continuation link.'])test('explicit actor or ordering duty: '+s,async()=>assert.equal(state(await run(s,'Ignore'),s),'confirmed'));
const proposal='A dashboard is proposed, subject to agreement on format.';
for(const s of ['For this dashboard, show usage statistics.','It must display usage statistics.','This proposal must include usage statistics.'])test('adjacent proposal reference: '+s,async()=>assert.equal(state(await run(proposal+'\n'+s),s),'unclear'));
test('reference chain preserves provisional scope',async()=>{const a='For this dashboard, show usage statistics.',b='It must display daily totals.';const r=await run(proposal+'\n'+a+'\n'+b);assert.equal(state(r,a),'unclear');assert.equal(state(r,b),'unclear');});
test('unrelated explicit requirement stays confirmed',async()=>{const s='Store the waiting checkpoint before emitting a resumable receipt.';assert.equal(state(await run(proposal+'\n'+s),s),'confirmed');});
test('blank-line boundary does not propagate unnamed topic',async()=>{const s='It must display usage statistics.';const r=await run(proposal+'\n\n'+s);assert.equal(state(r,s),'confirmed');});
for(const s of ['The routing milestone might precede the checkpoint milestone.','The routing milestone must precede the checkpoint milestone if funding is approved.','If saving fails, the service must report an error or omit the resume target.','The service must store private credentials before emitting a receipt.'])test('no deterministic promotion: '+s,async()=>assert.notEqual(state(await run(s,'Ignore'),s),'confirmed'));
