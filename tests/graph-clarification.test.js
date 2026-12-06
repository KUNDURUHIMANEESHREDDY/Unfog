'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createClauseAdapter}=require('../modules/qwen-clause.cjs');
const {analyze}=require('../engine'),{assess}=require('../modules/scopeguard.cjs');
const mock=label=>createClauseAdapter({fetchImpl:async(_,o)=>{const p=JSON.parse(o.body);return {ok:true,json:async()=>({message:{content:JSON.stringify(Object.fromEntries(p.format.required.map(k=>[k,label])))}})};}});
const clarify=(s,a)=>s+'\n\nClient clarification:\n'+a;
async function run(s,label='Features'){const raw=await mock(label).extract(s),b=analyze(s,raw.records),before=JSON.stringify(b),r=assess(b,{projectId:'test',limit:64});assert.equal(r.approvalAutomation,'locked');assert.equal(JSON.stringify(b),before);for(const n of r.dependencyGraph.nodes)for(const e of n.evidence)assert.equal(s.slice(...e.span),e.text);return {b,g:r.dependencyGraph};}
const state=(x,n)=>x.g.nodes.find(y=>y.name===n).state;
test('exact prior proposal clarified even with wrong acceptance label',async()=>{const s=clarify('Maybe include consent.','Include consent.'),x=await run(s,'Acceptance criteria');assert(x.b.confirmed.some(r=>r.field==='Features'&&r.evidence==='Include consent.'));assert(x.b.unclear.some(r=>r.evidence==='Maybe include consent.'));});
test('plain negative after inclusion remains contradiction even when compiler downgrades inclusion',async()=>{const x=await run(clarify('Include login.\nInclude audit.\naudit depends on login.','No login.'));assert.equal(state(x,'login'),'conflict');assert.equal(state(x,'audit'),'blocked');});
test('explicit withdrawal resolves polarity to excluded but does not grant approval',async()=>{const x=await run(clarify('Include login.\nInclude audit.\naudit depends on login.','Withdraw login from scope.'));assert.equal(state(x,'login'),'excluded');assert.equal(state(x,'audit'),'blocked');assert(!x.b.confirmed.some(r=>/^(?:Include login|Withdraw login)/i.test(r.evidence)));});
test('later re-inclusion after explicit withdrawal is unresolved contradiction',async()=>{const x=await run(clarify(clarify('Include login.\nInclude audit.\naudit depends on login.','Withdraw login from scope.'),'Include login.'));assert.equal(state(x,'login'),'conflict');assert.equal(state(x,'audit'),'blocked');});
test('unresolved authority cannot be bypassed by exact inclusion',async()=>{const x=await run(clarify('Include export.\nMaybe include consent.\nexport only if consent is approved.\nOnly the curator can approve consent.\nVendor: I approve consent.','Include consent.'),'Acceptance criteria');assert(!x.b.confirmed.some(r=>r.evidence==='Include consent.'));assert.equal(state(x,'consent'),'authority-review');assert.notEqual(state(x,'export'),'eligible');});
test('conditional, unrelated and unlabelled suggestions never get the special clarification override',async()=>{for(const s of [clarify('Maybe include login.','Include login if approved.'),clarify('Maybe include login.','Include audit.'),'Maybe include login.\nInclude login.']){const x=await run(s,'Acceptance criteria');assert(!x.b.confirmed.some(r=>/^Include /i.test(r.evidence)));}});
test('withdrawal attributed to a claimed role remains authority review',async()=>{const x=await run(clarify('Include login.\nInclude audit.\naudit depends on login.\nOnly the manager can approve login.','Withdraw login from scope.'));assert.equal(state(x,'login'),'authority-review');assert.equal(state(x,'audit'),'blocked');});


test('ordinary model Features label cannot confirm a named authority-gated inclusion',async()=>{
 const x=await run(clarify('Include notifications.\nInclude verification.\nMaybe include authorization.\nnotifications depends on verification.\nverification only if authorization is approved.\nOnly the supervisor can approve authorization.\nVendor: I approve authorization.\nSupervisor: I approve authorization.','Include authorization.'),'Features');
 assert(!x.b.confirmed.some(r=>r.evidence==='Include authorization.'));
 assert(x.b.unclear.some(r=>r.evidence==='Include authorization.'));
 assert(state(x,'authorization')==='authority-review');
 assert(state(x,'notifications')==='blocked');
 assert(x.b.confirmed.some(r=>r.evidence==='Include notifications.'));
});
test('named authority rule does not downgrade unrelated operational duties',async()=>{
 const x=await run('Staff must approve reservations.\nInclude notifications.\nOnly the supervisor can approve authorization.');
 assert(x.b.confirmed.some(r=>r.evidence==='Staff must approve reservations.'));
 assert(x.b.confirmed.some(r=>r.evidence==='Include notifications.'));
});
