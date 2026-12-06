'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {reconcile,createClauseAdapter}=require('../modules/qwen-clause.cjs');
const rec=evidence=>({field:'Features',status:'confirmed',evidence,question:null});
const examples=[
['The tool must send promotional offers.','The board has withdrawn permission to send promotional offers.','The tool must send trip reminders.','The tool must record promotional offers.'],
['The portal must export confidential acquisition notes.','Correction: confidential acquisition note exports are excluded.','The portal must export public exhibition schedules.','The portal must record confidential acquisition notes.'],
['The tracker must share inspection summaries.','Sharing inspection summaries is outside the agreed scope.','The tracker must share inspection photographs.','The tracker must store inspection summaries.'],
['The application must notify registered members.','Correction: notifying registered members is excluded from this release.','The application must notify staff.','The application must record registered members.'],
['The system must publish contact details.','The client has not approved publishing contact details.','The system must publish inventory summaries.','The system must record contact details.']
];
for(const [target,notice,other,distinct] of examples)test('specific contradiction: '+notice,()=>{const records=[target,other,distinct,notice].map(rec);reconcile([target,other,distinct,notice].join('\n'),records);assert.deepEqual(records.map(x=>x.status),['unclear','confirmed','confirmed','unclear']);});
test('ambiguous correction stays unresolved for named action only',()=>{const r=['Staff must approve reservations.','Staff must approve refunds.','Staff must record receipts.'].map(rec);reconcile(r.map(x=>x.evidence).join('\n')+'\nCorrection: staff approval is no longer required.',r);assert.deepEqual(r.map(x=>x.status),['unclear','unclear','confirmed']);});
test('same action and object with new explicit request stays conflict, not automatic approval',()=>{const r=['The tool must send promotional offers.','The tool must send promotional offers again.'].map(rec);reconcile(r[0].evidence+'\nThe board has withdrawn permission to send promotional offers.\n'+r[1].evidence,r);assert.deepEqual(r.map(x=>x.status),['unclear','unclear']);});
test('different object qualifiers remain distinct',()=>{const r=['The portal must export confidential acquisition notes.','The portal must export public acquisition notes.'].map(rec);reconcile(r.map(x=>x.evidence).join('\n')+'\nCorrection: confidential acquisition note exports are excluded.',r);assert.deepEqual(r.map(x=>x.status),['unclear','confirmed']);});
test('unrelated approval cannot revoke the requested duty',()=>{const r=[rec('The system must send booking receipts.')];reconcile(r[0].evidence+'\nThe board has withdrawn permission to send promotional offers.',r);assert.equal(r[0].status,'confirmed');});
test('conditional funding is not a confirmed feature',async()=>{const a=createClauseAdapter({fetchImpl:async(_,o)=>({ok:true,json:async()=>({message:{content:JSON.stringify(Object.fromEntries(JSON.parse(o.body).format.required.map(k=>[k,'Features'])))}})})});const r=await a.extract('If the sponsor approves more funding, add an external advertising directory.');assert(!r.records.some(x=>x.status==='confirmed'));});


const matcher=require('../modules/contradiction-matcher.cjs');
test('explicit actor identity is not conflated',()=>{
 const w=matcher.withdrawal('Correction: the portal must export audit reports is no longer approved.');
 assert(matcher.matches(w,matcher.identity('The portal must export audit reports.')));
 assert(!matcher.matches(w,matcher.identity('The tracker must export audit reports.')));
});
test('object qualifiers and action must both agree',()=>{
 const w=matcher.withdrawal('Correction: exporting private inspection records is excluded.');
 assert(matcher.matches(w,matcher.identity('The system must export private inspection records.')));
 assert(!matcher.matches(w,matcher.identity('The system must export public inspection records.')));
 assert(!matcher.matches(w,matcher.identity('The system must store private inspection records.')));
});
test('compound and ambiguous targets are not guessed',()=>{
 assert.equal(matcher.withdrawal('Correction: exporting reports or publishing summaries is excluded.'),null);
 assert.equal(matcher.identity('The system must export reports and publish summaries.'),null);
 assert.equal(matcher.identity('The system must constructor report.'),null);
});
test('authorization trigger is separate from ordinary approval event',()=>{
 assert(matcher.conditionalApproval('If the board approves additional funding, add a donor directory.'));
 assert(!matcher.conditionalApproval('When the client approves a refund, the system must send a receipt.'));
});
