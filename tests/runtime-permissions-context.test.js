'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createClauseAdapter}=require('../modules/qwen-clause.cjs');
const {analyze}=require('../engine');
async function run(s,label='Ignore'){const a=createClauseAdapter({fetchImpl:async(_,o)=>({ok:true,json:async()=>({message:{content:JSON.stringify(Object.fromEntries(JSON.parse(o.body).format.required.map(k=>[k,label])))}})})});const r=analyze(s,(await a.extract(s)).records);assert(r.records.every(x=>x.span===null||s.slice(...x.span)===x.evidence));return r;}
test('a cancelled runtime booking does not cancel the release requirement',async()=>{
 const s='When a laboratory appointment is canceled, the portal must release the reserved instrument.';
 for(const label of ['Ignore','Features'])assert((await run(s,label)).confirmed.some(x=>x.field==='Features'&&x.evidence===s));
});
test('a correction still withdraws a named feature, even one involving cancellation',async()=>{
 const s='When a laboratory appointment is canceled, the portal must release the reserved instrument. Correction: releasing the reserved instrument is no longer required.';
 assert(!(await run(s,'Features')).confirmed.some(x=>x.evidence.includes('release the reserved instrument')));
});
test('permission to edit own data survives model abstention',async()=>{
 const s='Mentors may edit their own appointment notes.';assert((await run(s)).confirmed.some(x=>x.field==='Features'&&x.evidence===s));
});
test('permission to save own records survives uncertain model label',async()=>{
 const s='Participants may save their own reading histories.';assert((await run(s,'Unclear')).confirmed.some(x=>x.field==='Features'&&x.evidence===s));
});
test('future permission proposals and external approval remain unresolved',async()=>{
 for(const s of ['Mentors may edit their own notes if funding is approved.','Participants may save their own records subject to approval.','Maybe participants may edit their own profiles.','Mentors may edit their own notes or delete the shared register.']){
 assert.equal((await run(s,'Features')).confirmed.length,0,s);}
});
test('established public service is not content ownership',async()=>{
 const s='The planetarium provides guided walks to visitors. The station provides educational programmes to residents. The client will supply tour descriptions.';
 const r=await run(s,'Content ownership');
 assert(!r.confirmed.some(x=>/guided walks|educational programmes/.test(x.evidence)));
 assert(r.confirmed.some(x=>x.field==='Content ownership'&&x.evidence.includes('client will supply')));
});
test('runtime trigger cannot bypass external approval or explicit scope withdrawal',async()=>{
 for(const s of ['When a booking is cancelled, the system must release the slot if the sponsor approves funding.','When the proposed integration is cancelled, the portal must add a replacement module.']){
 assert.equal((await run(s,'Features')).confirmed.length,0,s);}
});
