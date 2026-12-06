'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createClauseAdapter,reconcile}=require('../modules/qwen-clause.cjs');
const rec=evidence=>({field:'Features',status:'confirmed',evidence,question:null});
test('incumbent present-tense operation is not a requested feature',async()=>{
 const source='The legacy application currently sends weekly reports. The contractor must configure access logs.';
 const a=createClauseAdapter({fetchImpl:async(_,o)=>({ok:true,json:async()=>({message:{content:JSON.stringify(Object.fromEntries(JSON.parse(o.body).format.required.map(k=>[k,'Features'])))}})})});
 const {records}=await a.extract(source);
 assert(!records.some(r=>r.status==='confirmed'&&r.evidence.includes('legacy application')));
 assert(records.some(r=>r.status==='confirmed'&&r.evidence.includes('configure access logs')));
});
test('nominalized specific withdrawal preserves unrelated feature',()=>{
 const a=rec('Staff must approve reservations.'),b=rec('Staff must approve refunds.');
 reconcile(a.evidence+' '+b.evidence+' Correction: staff approval of reservations is no longer required.',[a,b]);
 assert.deepEqual([a.status,b.status],['unclear','confirmed']);
});
test('explicit shorter action withdrawal matches generic system actor',()=>{
 const a=rec('The system must export grant reports.'),b=rec('The system must export audit reports.');
 reconcile(a.evidence+' '+b.evidence+' Correction: export grant reports is not approved.',[a,b]);
 assert.deepEqual([a.status,b.status],['unclear','confirmed']);
});
test('ambiguous abbreviated correction cannot silently keep matching scope approved',()=>{
 const a=rec('Staff must approve reservations.'),b=rec('Staff must approve refunds.'),c=rec('Staff must record receipts.');
 reconcile(a.evidence+' '+b.evidence+' '+c.evidence+' Correction: staff approval is no longer required.',[a,b,c]);
 assert.deepEqual([a.status,b.status,c.status],['unclear','unclear','confirmed']);
});
