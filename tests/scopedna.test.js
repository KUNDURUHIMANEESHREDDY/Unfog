'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {analyze,reviewOnly,compile}=require('../engine');
const {createBaseline,compare}=require('../modules/scopedna.cjs');
function brief(s,rows){return analyze(s,rows.map(([field,evidence,status='confirmed'])=>{const start=s.indexOf(evidence);assert(start>=0);return {field,evidence,status,span:[start,start+evidence.length],question:status==='confirmed'?null:'Review this.'};}));}
const original=()=>brief('Build a website. Include notifications. Budget is INR 10000.',[['Deliverable','Build a website.'],['Features','Include notifications.'],['Budget','Budget is INR 10000.']]);
const review=(b,ids=b.confirmed.map(r=>r.id))=>createBaseline(b,{projectId:'p1',reviewedRecordIds:ids,reviewedBy:'test-reviewer',reviewedAt:'2026-12-05T12:00:00Z'});
const cmp=(b,n,options={})=>compare(b,n,{projectId:'p1',completeRevision:true,...options});
test('baseline requires explicit reviewer metadata and selected confirmed candidates',()=>{
 const b=original();assert.throws(()=>createBaseline(b),/review/i);assert.throws(()=>review(b,[b.missing[0].id]),/confirmed/i);
 const base=review(b,[b.confirmed[0].id]);assert.equal(base.requirements.length,1);assert.equal(base.requirements[0].evidence,b.confirmed[0].evidence);
 assert.equal(base.reviewedBy,'test-reviewer');assert(Object.isFrozen(base.requirements[0].span));
});
test('stable reviewed identities survive reorder and changed compiler record ids',()=>{
 const b=review(original()),n=brief('Budget is INR 10000. Include notifications. Build a website.',[['Budget','Budget is INR 10000.'],['Features','Include notifications.'],['Deliverable','Build a website.']]);
 const d=cmp(b,n);assert.equal(d.unchanged.length,3);assert.deepEqual(d.unchanged.map(x=>x.requirementId).sort(),b.requirements.map(x=>x.id).sort());assert.equal(d.additions.length+d.removals.length+d.modifications.length,0);
});
test('new feature is only a proposed addition; baseline and draft remain unchanged',()=>{
 const b=review(original()),n=brief(b.source+' Include search.',[['Deliverable','Build a website.'],['Features','Include notifications.'],['Budget','Budget is INR 10000.'],['Features','Include search.']]);
 const old=JSON.stringify(b),draft=compile(n),d=cmp(b,n);assert.equal(d.additions.length,1);assert.equal(d.additions[0].after.evidence,'Include search.');assert.equal(d.additions[0].status,'proposed');assert.equal(JSON.stringify(b),old);assert.equal(compile(n),draft);
});
test('complete replacement can propose a removal; partial input cannot',()=>{
 const b=review(original()),n=brief('Build a website. Budget is INR 10000.',[['Deliverable','Build a website.'],['Budget','Budget is INR 10000.']]);
 assert.equal(cmp(b,n).removals.length,1);const partial=cmp(b,n,{completeRevision:false});assert.equal(partial.removals.length,0);assert(partial.unresolved.some(x=>x.before?.evidence==='Include notifications.'));
});
test('unique scalar budget modification preserves reviewed identity',()=>{
 const b=review(original()),n=brief('Build a website. Include notifications. Budget is INR 15000.',[['Deliverable','Build a website.'],['Features','Include notifications.'],['Budget','Budget is INR 15000.']]);
 const d=cmp(b,n);assert.equal(d.modifications.length,1);assert.equal(d.modifications[0].requirementId,b.requirements.find(x=>x.field==='Budget').id);assert.equal(d.modifications[0].after.evidence,'Budget is INR 15000.');assert.equal(d.additions.length+d.removals.length,0);
});
test('explicit mapping supports edited features and rejects duplicate or cross-field mappings',()=>{
 const b=review(original()),n=brief('Build a website. Include email notifications. Budget is INR 10000.',[['Deliverable','Build a website.'],['Features','Include email notifications.'],['Budget','Budget is INR 10000.']]);
 const id=b.requirements.find(x=>x.field==='Features').id,recordId=n.confirmed.find(x=>x.field==='Features').id;
 assert.equal(cmp(b,n).modifications.length,0);
 const d=cmp(b,n,{matches:[{requirementId:id,recordId}]});assert.equal(d.modifications.length,1);assert.equal(d.modifications[0].requirementId,id);
 assert.throws(()=>cmp(b,n,{matches:[{requirementId:id,recordId:n.confirmed[0].id}]}),/field/i);
 assert.throws(()=>cmp(b,n,{matches:[{requirementId:id,recordId},{requirementId:id,recordId}]}),/match/i);
});
test('competing scalar values are unresolved not guessed',()=>{
 const b=review(original()),n=brief('Build a website. Include notifications. Budget is INR 15000. Budget is INR 20000.',[['Deliverable','Build a website.'],['Features','Include notifications.'],['Budget','Budget is INR 15000.'],['Budget','Budget is INR 20000.']]);
 const d=cmp(b,n);assert.equal(d.modifications.length,0);assert(d.unresolved.some(x=>x.before?.field==='Budget'));assert(!d.removals.some(x=>x.before.field==='Budget'));
});
test('unclear evidence prevents a mistaken removal',()=>{
 const b=review(original()),n=brief('Build a website. Maybe include notifications. Budget is INR 10000.',[['Deliverable','Build a website.'],['Features','Maybe include notifications.','unclear'],['Budget','Budget is INR 10000.']]);
 const d=cmp(b,n);assert.equal(d.removals.length,0);assert(d.unresolved.some(x=>x.before?.field==='Features'));assert(!d.additions.some(x=>x.after.field==='Features'));
});
test('dependency requires explicit direction, unique endpoints and exact evidence',()=>{
 const s='Include login. Include checkout. checkout depends on login.',n=brief(s,[['Features','Include login.'],['Features','Include checkout.']]),b=review(n);
 const d=cmp(b,n);assert.equal(d.dependencies.length,1);const e=d.dependencies[0];assert.equal(e.from,b.requirements.find(r=>r.evidence==='Include checkout.').id);assert.equal(e.to,b.requirements.find(r=>r.evidence==='Include login.').id);assert.equal(s.slice(...e.span),e.evidence);assert.equal(e.status,'proposed');
});
test('tentative dependencies and unresolved endpoints are not silently linked',()=>{
 for(const s of ['Include login. Include checkout. Maybe checkout depends on login.','Include login. Include checkout. checkout depends on hosting.']){
 const n=brief(s,[['Features','Include login.'],['Features','Include checkout.']]);assert.equal(cmp(review(n),n).dependencies.length,0);}
});
test('review-only input cannot create baseline or infer removals',()=>{
 assert.throws(()=>review(reviewOnly('Build a website.')),/review/i);const d=cmp(review(original()),reviewOnly('Build a website.'));assert.equal(d.status,'unavailable');assert.equal(d.removals.length,0);
});
test('wrong project, tampered baseline and invalid evidence fail closed',()=>{
 const b=review(original()),n=original();assert.throws(()=>cmp(b,n,{projectId:'p2'}),/project/i);
 const bad=JSON.parse(JSON.stringify(b));bad.requirements[0].evidence='fabricated';assert.throws(()=>cmp(bad,n),/baseline|evidence/i);
 n.records[0].span=[0,1];assert.throws(()=>cmp(b,n),/evidence/i);
});
test('baseline carries forward reviewed identities only through explicit new review',()=>{
 const b=review(original()),n=brief('Build a website. Include notifications. Budget is INR 15000.',[['Deliverable','Build a website.'],['Features','Include notifications.'],['Budget','Budget is INR 15000.']]);
 const next=createBaseline(n,{projectId:'p1',reviewedRecordIds:n.confirmed.map(r=>r.id),reviewedBy:'test-reviewer',reviewedAt:'2026-12-05T13:00:00Z',previous:b});
 assert.equal(next.requirements.find(r=>r.field==='Budget').id,b.requirements.find(r=>r.field==='Budget').id);assert.equal(b.requirements.find(r=>r.field==='Budget').evidence,'Budget is INR 10000.');assert.equal(next.revision,2);
});

test('competing new scalar value is unresolved even when old value remains present',()=>{
 const b=review(original()),n=brief(b.source+' Budget is INR 20000.',[['Deliverable','Build a website.'],['Features','Include notifications.'],['Budget','Budget is INR 10000.'],['Budget','Budget is INR 20000.']]);
 const d=cmp(b,n);assert(!d.additions.some(x=>x.after.field==='Budget'));assert(d.unresolved.some(x=>x.after?.field==='Budget'));
});
test('explicitly selected new baseline does not reuse retired identities',()=>{
 const b=review(original()),n=brief('Build a website. Budget is INR 10000.',[['Deliverable','Build a website.'],['Budget','Budget is INR 10000.']]);
 const opts={projectId:'p1',reviewedBy:'test-reviewer',reviewedAt:'2026-12-05T13:00:00Z'};
 const next=createBaseline(n,{...opts,reviewedRecordIds:n.confirmed.map(r=>r.id),previous:b});
 const restored=createBaseline(original(),{...opts,reviewedRecordIds:original().confirmed.map(r=>r.id),previous:next});
 assert.notEqual(restored.requirements.find(r=>r.field==='Features').id,b.requirements.find(r=>r.field==='Features').id);
});
test('quoted or negated explicit dependency cannot be inferred',()=>{
 for(const s of ['Include login. Include checkout. "checkout depends on login."', 'Include login. Include checkout. checkout does not depend on login.']){
 const n=brief(s,[['Features','Include login.'],['Features','Include checkout.']]);assert.equal(cmp(review(n),n).dependencies.length,0);}
});

test('recognized explicit dependency clause is not double counted as a new feature',()=>{
 const a=brief('Include login. Include checkout.',[['Features','Include login.'],['Features','Include checkout.']]);
 const b=brief(a.source+' checkout depends on login.',[['Features','Include login.'],['Features','Include checkout.'],['Features','checkout depends on login.']]);
 const d=cmp(review(a),b);
 assert.equal(d.dependencies.length,1);assert.equal(d.additions.length,0);assert.equal(d.unchanged.length,2);
 assert.equal(d.dependencies[0].evidence,'checkout depends on login.');
});

test('restored history validates every fingerprint, project, revision and lineage link',()=>{
 const {validateHistory}=require('../modules/scopedna.cjs');
 const b=review(original()),n=original(),next=createBaseline(n,{projectId:'p1',reviewedRecordIds:n.confirmed.map(r=>r.id),reviewedBy:'test-reviewer',reviewedAt:'2026-12-05T13:00:00Z',previous:b});
 assert.deepEqual(validateHistory([b,next],'p1'),[b,next]);
 assert.throws(()=>validateHistory([next],'p1'),/history|lineage/i);
 assert.throws(()=>validateHistory([b,next],'p2'),/project/i);
 const tampered=JSON.parse(JSON.stringify([b,next]));tampered[0].reviewedBy='other';
 assert.throws(()=>validateHistory(tampered,'p1'),/fingerprint/i);
 assert.throws(()=>validateHistory([b,b],'p1'),/history|lineage/i);
});
