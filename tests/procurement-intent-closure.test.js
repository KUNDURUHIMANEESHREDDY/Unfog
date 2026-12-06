'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createClauseAdapter}=require('../modules/qwen-clause.cjs');
const {analyze}=require('../engine');
async function run(s,label){const a=createClauseAdapter({fetchImpl:async(_,o)=>({ok:true,json:async()=>({message:{content:JSON.stringify(Object.fromEntries(JSON.parse(o.body).format.required.map(k=>[k,label])))}})})});const r=analyze(s,(await a.extract(s)).records);assert(r.records.every(x=>!x.span||s.slice(...x.span)===x.evidence));return r;}
test('procurement package is not incumbent operations or contract options',async()=>{
 const s='This bid solicitation is being issued to satisfy the requirement of the council for cloud-based storage and support services. One of the key priorities of the education strategy is to promote the region. The Archive Extranet has been in operation since February 2016. The Extranet is used by local institutions to access promotional materials. It is intended to result in the award of one contract for one year, plus three extension options.';
 const r=await run(s,'Features');assert.equal(r.confirmed.length,1);assert.equal(r.confirmed[0].field,'Deliverable');
});
test('explicit service assistance and coordinated duties survive abstention',async()=>{
 const s='Assistance is required to develop and support applications/software running on the records platform. Analysis, development and support of the software application are required of the resources. This will involve supporting many releases.';
 const r=await run(s,'Ignore');assert.equal(r.confirmed.filter(x=>x.field==='Features').length,3);
});
test('governed upload tool preserves capability and isolates a preference after an abbreviation',async()=>{
 const s='Required features:\n- Manual upload tools - (flexibility for users to import records through common templates etc. - without the requirements to involve suppliers, want as much automated as possible to reduce input where possible).';
 const r=await run(s,'Features');assert(r.confirmed.some(x=>x.evidence==='Manual upload tools'));assert(r.unclear.some(x=>x.evidence.includes('want as much automated as possible')));assert(!r.confirmed.some(x=>x.evidence.includes('as possible')));
});
test('expanded named product with parenthesized acronym survives abstention',async()=>{
 const s='The agency invites bidders to participate in our search for a cutting-edge Laboratory Information and Management System (LIMS) Solution.';
 const r=await run(s,'Ignore');assert(r.confirmed.some(x=>x.field==='Deliverable'&&x.evidence==='Laboratory Information and Management System (LIMS) Solution'));assert(!r.confirmed.some(x=>x.evidence.includes('cutting-edge')));
});
test('unresolved scalar decisions preserve their field without becoming confirmed',async()=>{
 const s='Budget: INR 50000, not yet approved. Deadline: TBD. The client has not decided whether to add a public portal.';
 const r=await run(s,'Features');assert.equal(r.confirmed.length,0);assert(r.unclear.some(x=>x.field==='Budget'&&x.evidence.includes('50000')));assert(r.unclear.some(x=>x.field==='Deadline'&&x.evidence.includes('TBD')));assert(r.unclear.some(x=>x.field==='Scope uncertainty'&&x.evidence.includes('public portal')));
});
test('procurement patterns do not authorize contingent requests',async()=>{
 for(const s of ['Assistance may be required to develop and support software.','If the sponsor approves funding, assistance is required to develop and support software.','The agency is considering a cutting-edge Records Management System.']){
 const r=await run(s,'Features');assert.equal(r.confirmed.length,0,s);}
});
