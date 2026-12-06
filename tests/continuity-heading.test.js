'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createClauseAdapter}=require('../modules/qwen-clause.cjs'),{analyze}=require('../engine');
async function run(s,label='Features'){const a=createClauseAdapter({fetchImpl:async(_,o)=>({ok:true,json:async()=>({message:{content:JSON.stringify(Object.fromEntries(JSON.parse(o.body).format.required.map(k=>[k,label])))}})})});const r=analyze(s,(await a.extract(s)).records);assert(r.records.every(x=>x.span===null||s.slice(...x.span)===x.evidence));return r;}
for(const label of ['Ignore','Features','Budget','Unclear']){
 for(const t of ['The existing collections desk must stay open during migration.','The service counter shall remain available throughout the transition.','The existing registry must stay online during data transfer.']){
  test('continuity '+label+' '+t,async()=>{const r=await run(t,label);assert(r.confirmed.some(x=>x.field==='Operational constraint'&&x.evidence===t));});
 }
 test('procurement heading '+label,async()=>{const h='Procurement notice: equipment booking';const s=h+'\nDevelop an equipment booking application.';const r=await run(s,label);assert(!r.records.some(x=>x.evidence===h));});
}
for(const t of ['The existing collections desk may stay open during migration.','The existing collections desk must stay open during migration if funding is approved.','The service counter shall remain available throughout the transition or close on weekends.']){
 test('uncertain continuity '+t,async()=>{const r=await run(t,'Unclear');assert(!r.confirmed.some(x=>x.field==='Operational constraint'));});
}
test('substantive procurement text preserved',async()=>{const s='Procurement notice: the portal must record booking dates.';const r=await run(s,'Features');assert(r.records.some(x=>x.evidence&&x.evidence.includes('record booking dates')));});
test('withdrawal remains blocked',async()=>{const s='The portal must export confidential acquisition notes.\nCorrection: confidential acquisition note exports are excluded.';assert(!(await run(s)).confirmed.length);});


const {isStructuralHeading}=require('../modules/briefcompiler.js');
test('procurement labels cannot hide imperative instructions',()=>{
 for(const s of ['Procurement notice: export inspection reports','Request for proposals: record incident dates','Invitation to tender: send receipts','Procurement title: provide public summaries','Procurement notice: archive inspection records']){
  assert.equal(isStructuralHeading(s),false,s);
 }
});
test('procurement titles remain structural',()=>{
 for(const s of ['Procurement notice: equipment booking','Request for proposals: archive migration portal','Invitation to tender: clinic appointment scheduling'])assert.equal(isStructuralHeading(s),true,s);
});
