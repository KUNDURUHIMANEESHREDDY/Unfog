'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createClauseAdapter}=require('../modules/qwen-clause.cjs');
const {analyze}=require('../engine');
const {sourceSentenceSpans}=require('../modules/briefcompiler');
async function run(s,label='Ignore'){const a=createClauseAdapter({fetchImpl:async(_,o)=>({ok:true,json:async()=>({message:{content:JSON.stringify(Object.fromEntries(JSON.parse(o.body).format.required.map(k=>[k,label])))}})})});const r=analyze(s,(await a.extract(s)).records);assert(r.records.every(x=>x.span===null||s.slice(...x.span)===x.evidence));return r;}
test('an explicit architect duty survives model abstention and keeps coordinated actions together',async()=>{
 const r=await run('The Software Architect will be required to assist the Manager in fulfilling some tasks, and assist and support the technical team with configuration.');
 assert(r.confirmed.some(x=>x.field==='Features'&&x.evidence.includes('assist the Manager')&&x.evidence.includes('support the technical team')));
});
test('role procurement is confirmed separately from contingent task authorization',async()=>{
 const r=await run('ABC requires the services of a Senior Database Modeller to work with delivery teams, as identified in each Task Authorization (TA).ABC requires the services of an Intermediate Database Modeller to assist them, as identified in each Task Authorization (TA).');
 for(const v of ['Senior Database Modeller','Intermediate Database Modeller'])assert(r.confirmed.some(x=>x.field==='Deliverable'&&x.evidence.includes(v)),v);
 assert(!r.confirmed.some(x=>x.evidence.includes('as identified')));assert(r.unclear.some(x=>x.evidence.includes('as identified')));
});
test('conditional or withdrawn role and work duties cannot be forced',async()=>{
 for(const s of ['ABC may require the services of a Senior Database Modeller to work with teams, as identified in each Task Authorization (TA).','The Software Architect will be required to assist the Manager if funding is available.','The architect will be required to support the team, subject to approval.','ABC requires the services of a Senior Database Modeller or a Business Analyst to work with teams, as identified in each Task Authorization (TA).']){
  assert.equal((await run(s)).confirmed.length,0,s);
 }
});
test('mixed procurement metadata retains explicit synchronization obligation separately',async()=>{
 const s='The Contractor must develop solutions for real time data synchronization between sites.The specialized resources required by ABC are as follows: one analyst.Bidders must submit a bid for all resources.';
 const r=await run(s,'Features');
 assert(r.confirmed.some(x=>x.evidence==='The Contractor must develop solutions for real time data synchronization between sites.'));
 assert(!r.confirmed.some(x=>x.evidence.includes('Bidders must submit')));
});
test('incumbent organizational provision is not client input ownership',async()=>{
 const r=await run('Within the Service &amp; Digital Branch, the Enterprise Solutions Directorate (ESD) at ABC provides intelligent automation solutions in support of program delivery. The client will provide product descriptions.','Content ownership');
 assert(!r.confirmed.some(x=>x.evidence.includes('Directorate')));
 assert(r.confirmed.some(x=>x.field==='Content ownership'&&x.evidence.includes('client will provide product descriptions')));
});
test('explicit on-demand procurement objective does not create a checklist commitment',async()=>{
 const r=await run('The goal of this procurement is to establish an on-demand vehicle for automation practitioners.');
 assert(r.confirmed.some(x=>x.field==='Objective'&&x.evidence.includes('on-demand vehicle')));assert.equal(r.checklist.length,0);
});
test('glued qualification heading is separated from an actual contractor expertise obligation',()=>{
 const s='The Contractor\u2019s resources are required to have expert knowledge on accessibility techniques.QUALIFICATIONAny interested bidder can compete.';
 assert.deepEqual(sourceSentenceSpans(s).map(m=>m[0]),['The Contractor\u2019s resources are required to have expert knowledge on accessibility techniques.','QUALIFICATIONAny interested bidder can compete.']);
});

test('capitalized role and possessive contractor subjects recover after glued punctuation',async()=>{
 const s='The agency is working on a modern tool.The Software Architect will be required to assist the manager. The decision is pending whether the tool can be released.The Contractor\u2019s resources are required to have expert knowledge on accessibility techniques.';
 const r=await run(s);
 for(const v of ['assist the manager','expert knowledge on accessibility techniques'])assert(r.confirmed.some(x=>x.evidence.includes(v)),v);
});
test('task authorization suffix does not require a comma',async()=>{
 const r=await run('ABC requires the services of a Senior Business Analyst to work with delivery teams as identified in each Task Authorization (TA).');
 assert(r.confirmed.some(x=>x.field==='Deliverable'&&x.evidence.includes('Senior Business Analyst')));
 assert(!r.confirmed.some(x=>x.evidence.includes('as identified')));
});
test('existing organizational services do not imply a new content commitment',async()=>{
 const r=await run('The association provides workshops to members. The client will provide workshop descriptions.','Content ownership');
 assert(!r.confirmed.some(x=>x.evidence.includes('provides workshops')));
 assert(r.confirmed.some(x=>x.evidence.includes('will provide workshop descriptions')));
});
test('inline mandatory list header governs the following marked items under abstention',async()=>{
 const r=await run('Create a book catalogue. Required features:\n- Search titles.\n- Export records.\nThe contractor must configure offline synchronization.');
 for(const v of ['Search titles','Export records','configure offline synchronization'])assert(r.confirmed.some(x=>x.evidence.includes(v)),v);
});

test('conditional passive future additions are not user permissions or approved scope',async()=>{
 const r=await run('The portal must store survey records. Field surveys may be added if separately approved. Users may export their own records.','Features');
 assert(!r.confirmed.some(x=>x.evidence.includes('Field surveys')));
 assert(r.unclear.some(x=>x.evidence.includes('Field surveys')));
 assert(r.confirmed.some(x=>x.evidence.includes('Users may export')));
 assert(r.confirmed.some(x=>x.evidence.includes('store survey records')));
});


test('newly separated existing implemented system description is not an implementation obligation',async()=>{
 const r=await run('The agency requires technical consultation for its archive. This ARC is a system of document management tools implemented in the Cloud. The contractor must configure backups.','Features');
 assert(!r.confirmed.some(x=>x.evidence.includes('implemented in the Cloud')));
 assert(r.confirmed.some(x=>x.evidence.includes('technical consultation')));
 assert(r.confirmed.some(x=>x.evidence.includes('configure backups')));
});
