'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createClauseAdapter}=require('../modules/qwen-clause.cjs');
const {analyze}=require('../engine');
async function run(s,label='Features'){const a=createClauseAdapter({fetchImpl:async(_,o)=>({ok:true,json:async()=>({message:{content:JSON.stringify(Object.fromEntries(JSON.parse(o.body).format.required.map(k=>[k,label])))}})})});const r=analyze(s,(await a.extract(s)).records);assert(r.records.every(x=>x.span===null||s.slice(...x.span)===x.evidence));return r;}
test('explicit count-based playback and retrieval acceptance criteria survive model abstention',async()=>{
 for(const s of ['Acceptance criteria: all 32 demonstration clips must play without errors.','Acceptance criteria: every one of 17 sample recordings plays.','Acceptance criteria: 60 of 60 indexed titles are found by keyword.']){
  const r=await run(s,'Ignore');assert(r.confirmed.some(x=>x.field==='Acceptance criteria'&&x.evidence===s),s);
 }
});
test('non-measurable aesthetic acceptance remains unclear',async()=>{
 const r=await run('Acceptance criteria: attractive and modern.','Acceptance criteria');assert.equal(r.confirmed.length,0);
});
test('external approval conditions cannot become scope even with a positive model label',async()=>{
 for(const s of ['If funding is approved, add automatic reminders.','Add a new reporting module if the budget is approved.','If the sponsor approves the proposal, introduce an additional dashboard.']){
  const r=await run(s);assert.equal(r.confirmed.length,0,s);assert(r.unclear.some(x=>x.evidence===s));
 }
});
test('authorized conditional product behavior remains a feature',async()=>{
 const s='If a reservation expires, the system must release the slot.';const r=await run(s);assert(r.confirmed.some(x=>x.field==='Features'&&x.evidence===s));
});
test('separate an explicit target audience from the requested product',async()=>{
 const r=await run('Create a workshop registration portal for volunteers.','Ignore');
 assert(r.confirmed.some(x=>x.field==='Deliverable'&&x.evidence==='Create a workshop registration portal'));
 assert(r.confirmed.some(x=>x.field==='Audience'&&x.evidence==='for volunteers.'));
 assert(r.checklist.includes('Create a workshop registration portal'));assert(!r.checklist.includes('for volunteers.'));
});
test('purpose or unresolved target audience must not be converted to definite audience',async()=>{
 for(const s of ['Build a platform for booking appointments.','Create a portal for teachers or students.','We might create a portal for staff.','Build a portal for staff if approved.']){
  const r=await run(s,'Ignore');assert(!r.confirmed.some(x=>x.field==='Audience'),s);
 }
});
test('existing institutional services remain context, not promised input assets',async()=>{
 const r=await run('The institute provides evening classes to residents. The broadcaster provides community workshops to listeners. The client will provide course descriptions.','Content ownership');
 assert(!r.confirmed.some(x=>/provides evening classes|provides community workshops/.test(x.evidence)));
 assert(r.confirmed.some(x=>x.field==='Content ownership'&&x.evidence.includes('client will provide course descriptions')));
});

test('explicit standalone audience label survives abstention',async()=>{
 const r=await run('Audience: librarians.','Ignore');assert(r.confirmed.some(x=>x.field==='Audience'&&x.evidence==='Audience: librarians.'));
});
test('audience-like purpose is not classified as a person group',async()=>{
 const r=await run('Create an archive for staff records.','Ignore');assert(!r.confirmed.some(x=>x.field==='Audience'));
});
