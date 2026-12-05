'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {analyze,reviewOnly,compile}=require('../engine');
const {createBaseline}=require('../modules/scopedna.cjs');
const {assess}=require('../modules/scopeguard.cjs');
function brief(source,rows){return analyze(source,rows.map(([field,evidence,status='confirmed'])=>({field,evidence,status,span:[source.indexOf(evidence),source.indexOf(evidence)+evidence.length],question:status==='confirmed'?null:'Review this.'})));}
const baseBrief=()=>brief('Build a website. Include login. Include checkout. checkout depends on login.',[['Deliverable','Build a website.'],['Features','Include login.'],['Features','Include checkout.']]);
function history(b=baseBrief()){return [createBaseline(b,{projectId:'p1',reviewedRecordIds:b.confirmed.map(r=>r.id),reviewedBy:'test-reviewer',reviewedAt:'2026-12-05T12:00:00Z'})];}
const run=(b,h=history(),opts={})=>assess(b,{projectId:'p1',history:h,completeRevision:true,...opts});
const kinds=o=>o.risks.map(r=>r.kind);
test('new candidate outside reviewed scope is potential expansion, not approved scope',()=>{
 const b=brief('Build a website. Include login. Include checkout. Include search.',[['Deliverable','Build a website.'],['Features','Include login.'],['Features','Include checkout.'],['Features','Include search.']]);
 const o=run(b);const r=o.risks.find(r=>r.kind==='scope-expansion');assert(r);assert(r.evidence.some(e=>e.text==='Include search.'));assert.equal(o.approvalAutomation,'locked');assert.equal(r.status,'advisory');
});
test('removed prerequisite raises dependent review using original baseline evidence',()=>{
 const b=brief('Build a website. Include checkout.',[['Deliverable','Build a website.'],['Features','Include checkout.']]),h=history(),o=run(b,h);
 const r=o.risks.find(r=>r.kind==='dependency-impact');assert(r);assert.equal(r.requirementIds.length,2);assert(r.evidence.some(e=>e.source==='baseline'&&e.text==='checkout depends on login.'));assert(kinds(o).includes('scope-removal'));
});
test('partial revision does not imply withdrawal or removed prerequisite',()=>{
 const b=brief('Build a website. Include checkout.',[['Deliverable','Build a website.'],['Features','Include checkout.']]),o=run(b,history(),{completeRevision:false});
 assert(!kinds(o).includes('scope-removal'));assert(!kinds(o).includes('dependency-impact'));assert(kinds(o).includes('identity-review'));
});
test('conflicting deadlines have both exact revised spans',()=>{
 const b=analyze('Build a website. The deadline is 2027-01-10. The deadline is 2027-02-10.');
 const r=run(b,[]).risks.find(r=>r.kind==='unresolved-conflict');assert(r);assert.equal(r.evidence.length,2);assert(r.evidence.every(e=>b.source.slice(...e.span)===e.text));
});
test('no baseline reports review gap, not scope expansion',()=>{
 const o=run(analyze('Build a modern website.'),[]);assert(kinds(o).includes('baseline-missing'));assert(kinds(o).includes('open-decision'));assert(!kinds(o).includes('scope-expansion'));
});
test('missing decisions carry no invented evidence; client options remain hypothetical',()=>{
 const o=run(analyze('Build a website.'),[]),r=o.risks.find(r=>r.kind==='open-decision'&&r.field==='Budget');assert(r);assert.deepEqual(r.evidence,[]);assert(r.alternatives.every(x=>x.status==='hypothetical'));
});
test('review-only failure returns unavailable and no inferred changes',()=>{
 const o=run(reviewOnly('Build a website.'));assert.equal(o.status,'unavailable');assert.equal(o.approvalAutomation,'locked');assert.deepEqual(o.risks,[]);
});
test('explicit same-field mapping yields proposed modification',()=>{
 const b=brief('Build a website. Include login. Include email checkout.',[['Deliverable','Build a website.'],['Features','Include login.'],['Features','Include email checkout.']]),h=history();
 const old=h[0].requirements.find(r=>r.evidence==='Include checkout.'),now=b.confirmed.find(r=>r.evidence==='Include email checkout.');
 const o=run(b,h,{matches:[{requirementId:old.id,recordId:now.id}]});assert(kinds(o).includes('scope-modification'));assert(!kinds(o).includes('scope-expansion'));
});
test('source and baseline immutable, exact evidence, no approval output',()=>{
 const b=analyze('Build a modern website. Make it scalable.'),h=JSON.parse(JSON.stringify(history())),before=JSON.stringify([b,h]),draft=compile(b),o=run(b,h);
 assert.equal(JSON.stringify([b,h]),before);assert(!Object.isFrozen(h[0].requirements));assert.equal(compile(b),draft);assert(Object.isFrozen(o)&&Object.isFrozen(o.risks));assert(!('confirmed' in o));assert(!('approved' in o));
 for(const r of o.risks)for(const e of r.evidence)assert.equal((e.source==='baseline'?h.at(-1).source:b.source).slice(...e.span),e.text);
});
test('tampered history, wrong project, invalid spans, oversized limit fail closed',()=>{
 const b=baseBrief(),h=JSON.parse(JSON.stringify(history()));h[0].reviewedBy='tampered';
 assert.throws(()=>run(b,h),/fingerprint/i);assert.throws(()=>run(b,history(),{projectId:'p2'}),/project/i);
 assert.throws(()=>run(b,history(),{limit:0}),/limit/i);b.records[0].span=[0,1];assert.throws(()=>run(b),/evidence/i);
});
test('bounded risk output reports omitted findings and never unlocks automation',()=>{
 const o=run(analyze('Build a modern website. Make it scalable.'),[],{limit:1});assert.equal(o.risks.length,1);assert(o.omitted>0);assert.equal(o.approvalAutomation,'locked');
});
test('baseline dependency candidates must connect a changed prerequisite, not imply all changes are impacts',()=>{
 const b=brief('Build a website. Include login. Include checkout. Include search.',[['Deliverable','Build a website.'],['Features','Include login.'],['Features','Include checkout.'],['Features','Include search.']]);assert(!kinds(run(b)).includes('dependency-impact'));
});
