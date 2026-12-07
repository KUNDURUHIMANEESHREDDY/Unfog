'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createClauseAdapter}=require('../modules/qwen-clause.cjs'),{analyze}=require('../engine.js'),{assess}=require('../modules/scopeguard.cjs');
async function run(source,label='Features'){
 const a=createClauseAdapter({fetchImpl:async(_,o)=>({ok:true,json:async()=>({message:{content:JSON.stringify(Object.fromEntries(JSON.parse(o.body).format.required.map(k=>[k,label])))}})})});
 const r=analyze(source,(await a.extract(source)).records);
 for(const x of r.records)if(x.span)assert.equal(source.slice(...x.span),x.evidence);
 assert.equal(assess(r,{projectId:'withdrawal-regression',history:[],limit:64}).approvalAutomation,'locked');
 return r;
}
const status=(r,text)=>{const hits=r.records.filter(x=>typeof x.evidence==='string'&&x.evidence.includes(text));assert(hits.length,text);return hits.some(x=>x.status==='confirmed')?'confirmed':'unclear';};
test('work-level non-pursuit holds earlier ambiguous work for review',async()=>{
 const s='Establish a secure connection between two grant systems, with auditable access and verified encryption.\nDocument the data movement between both systems and prepare incident runbooks.\nAfter discovery, the sponsor and the team agreed not to pursue the connectivity work at this time.';
 const r=await run(s);assert.equal(r.confirmed.length,0);assert.equal(status(r,'agreed not to pursue'),'unclear');
});
test('whole project abandonment cannot confirm prior scope',async()=>{
 const r=await run('Create a library catalogue.\nPrepare a librarian training guide.\nThe client decided not to proceed with this project.');
 assert.equal(r.confirmed.length,0);
});
for(const s of ['The original acceptance criterion for editing base fields was struck out.','Defer multi-zone resilience and log aggregation to later work.','Stakeholder sign-off and remediation are outside this work.','Changes to account settings are deferred.']){
 test('negative scope notice stays out of confirmed scope: '+s,async()=>assert.equal((await run(s)).confirmed.length,0));
}
test('named deferral does not invalidate an unrelated explicit requirement',async()=>{
 const r=await run('Create a project dashboard.\nDefer automated translations to later work.');
 assert.equal(status(r,'Create a project dashboard'),'confirmed');
 assert.equal(status(r,'Defer automated translations'),'unclear');
});
test('ordinary runtime deferral is not a project scope withdrawal',async()=>{
 const r=await run('Defer the animation until the page loads.');assert.equal(status(r,'Defer the animation'),'confirmed');
});
test('conditional non-pursuit does not revoke an earlier requirement',async()=>{
 const r=await run('Create a project dashboard.\nIf funding fails, the client may decide not to proceed with this project.');
 assert.equal(status(r,'Create a project dashboard'),'confirmed');
});
test('quoted examples cannot revoke the project',async()=>{
 const r=await run('Create a project dashboard.\nExample: The client decided not to proceed with this project.');
 assert.equal(status(r,'Create a project dashboard'),'confirmed');
});
test('later unrelated work remains available for explicit review',async()=>{
 const r=await run('Create a project dashboard.\nThe client decided not to proceed with this project.\nCreate a separate reporting portal.');
 assert.equal(status(r,'Create a project dashboard'),'unclear');
 assert.equal(status(r,'Create a separate reporting portal'),'confirmed');
});
