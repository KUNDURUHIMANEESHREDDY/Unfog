'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createClauseAdapter}=require('../modules/qwen-clause.cjs');
const {analyze}=require('../engine');
async function run(s,label='Features'){const a=createClauseAdapter({fetchImpl:async(_,o)=>({ok:true,json:async()=>({message:{content:JSON.stringify(Object.fromEntries(JSON.parse(o.body).format.required.map(k=>[k,label])))}})})});const r=analyze(s,(await a.extract(s)).records);assert(r.records.every(x=>!x.span||s.slice(...x.span)===x.evidence));return r;}
test('administrative sections and invited supplier roster cannot enter implementation scope',async()=>{
 const s='REQUIREMENT\nThis requirement is open only to those qualified Supply Arrangement Holders for the following categories:\n- Level 3 Programmer\n- Level 2 Analyst\n\nThe following SA Holders have been invited to submit a proposal:\n1. Example Consulting Inc.\n2. Another Company Ltd.\n\nDescription of Work:\nThe system must store approved inspection records.\nSECURITY REQUIREMENTS\nContractor: Reliability Status (upon contract award)\nLOCATION OF WORK AND TRAVEL\nThe work will be performed in hybrid style setting.\nDURATION OF CONTRACT\nThe contract period will be for one year with an option to extend it.';
 const r=await run(s);assert.deepEqual(r.confirmed.map(x=>x.evidence),['The system must store approved inspection records.']);
});
test('administrative headings do not suppress explicit product privacy constraints',async()=>{
 const s='SECURITY REQUIREMENTS\nThe system must not disclose private contact details.\nThe application must restrict access to private inspection notes.';
 const r=await run(s,'Features');assert.equal(r.confirmed.length,2);
});
test('amendment identifiers and procedural notices stay outside confirmed features',async()=>{
 const s='AMENDMENT NO. 004\nThis amendment is to answer bidders questions.\nAmendment 003 : Amendment of Annex E section 32 - Security requirement for suppliers.\nDelivery Point: 42 Sample Road.\nThe portal must export approved records.';
 const r=await run(s);assert.deepEqual(r.confirmed.map(x=>x.evidence),['The portal must export approved records.']);
});
test('alphabetic list inherits conditional task scope',async()=>{
 const s='Requirements may include, but are not limited to:\na.\tMigration of legacy records.\nb.\tImplementation of a reporting module.\nThe portal must store approved records.';
 const r=await run(s);assert.deepEqual(r.confirmed.map(x=>x.evidence),['The portal must store approved records.']);
});
test('role with modifier and own-record permission survives abstention',async()=>{
 const s='# Project overview\nCreate a theatre register.\n## Required workflow\nStage managers may download their own checkout records.';
 const r=await run(s,'Ignore');assert(r.confirmed.some(x=>x.field==='Features'&&x.evidence==='Stage managers may download their own checkout records.'));
});
test('unresolved scalar decisions preserve field across prose and corrections',async()=>{
 const s='The delivery date is TBD.\nThe client reports conflicting delivery dates.\nCorrection: the budget is no longer approved.\nIf funding is approved, add payment collection.';
 const r=await run(s,'Features');assert.equal(r.confirmed.length,0);
 for(const [field,evidence] of [['Deadline','The delivery date is TBD.'],['Deadline','The client reports conflicting delivery dates.'],['Budget','Correction: the budget is no longer approved.'],['Scope uncertainty','If funding is approved, add payment collection.']])assert(r.unclear.some(x=>x.field===field&&x.evidence===evidence),evidence);
});
