'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {analyze,clarificationPlan}=require('../engine'),{analyzeDependencies}=require('../modules/dependency-graph.cjs');
function run(s){const b=analyze(s,[...s.matchAll(/[^\r\n]+/g)].map(m=>({field:/^Include /i.test(m[0])?'Features':'Scope uncertainty',status:/^Include /i.test(m[0])?'confirmed':'unclear',evidence:m[0],span:[m.index,m.index+m[0].length],question:'Review '+m[0]})));const g=analyzeDependencies(b),p=clarificationPlan(b);for(const e of g.edges){assert.equal(s.slice(...e.evidence.span),e.evidence.text);for(const x of e.contextEvidence||[])assert.equal(s.slice(...x.span),x.text);}return {g,p};}
const links=g=>g.edges.map(e=>e.from+'>'+e.to).sort();
test('direction of paraphrased and inverted dependencies',()=>{const {g}=run('Maybe include audit.\nMaybe include login.\nMaybe include reports.\nMaybe include storage.\nreports requires audit.\nlogin is a prerequisite for audit.\naudit cannot proceed without storage.');assert.deepEqual(links(g),['audit>login','audit>storage','reports>audit']);});
test('adjacent unique referent retains antecedent evidence',()=>{const {g}=run('Maybe include audit.\nMaybe include login.\nIt requires audit.');assert.deepEqual(links(g),['login>audit']);assert(g.edges[0].contextEvidence.some(e=>e.text==='Maybe include login.'));});
test('ambiguous or stale pronoun never creates dependency',()=>{const {g}=run('Maybe include audit.\nMaybe include login.\nBudget is INR 5000.\nIt requires audit.');assert.deepEqual(links(g),[]);assert(g.referenceReviews.length);});
test('explicit alias resolves to named feature without inventing scope',()=>{const {g}=run('Maybe include registration.\nMaybe include reports.\nRegistration is also called enrolment.\nreports requires enrolment.');assert.deepEqual(links(g),['reports>registration']);assert(g.edges[0].contextEvidence.some(e=>e.text==='Registration is also called enrolment.'));});
test('competing alias claims fail closed',()=>{const {g}=run('Maybe include registration.\nMaybe include verification.\nMaybe include reports.\nRegistration is also called intake.\nVerification is also called intake.\nreports requires intake.');assert.deepEqual(links(g),[]);assert(g.referenceReviews.length);});
test('negation does not assert a dependency; competing relationship requires review',()=>{const a=run('Maybe include reports.\nMaybe include audit.\nreports does not depend on audit.');assert.deepEqual(links(a.g),[]);const b=run('Maybe include reports.\nMaybe include audit.\nreports requires audit.\nreports does not depend on audit.');assert.equal(b.g.relationshipConflicts.length,1);assert(b.p.rootQuestions.some(q=>q.kind==='relationship-conflict'));});
test('misleading examples and tentative relationships are not active edges',()=>{const {g}=run('Maybe include reports.\nMaybe include audit.\nExample: reports requires audit.\nreports might require audit.\nreports requires audit or export.\nreports requires audit?');assert.deepEqual(links(g),[]);});
test('approval paraphrase stays review-gated',()=>{const {g,p}=run('Include consent.\nMaybe include reports.\nreports can only proceed once consent is approved.');assert.deepEqual(links(g),['reports>consent']);assert.equal(g.edges[0].condition,'approved');assert(p.rootQuestions.some(q=>q.kind==='approval'));});


test('named positive prerequisite wording does not block exact inclusion clarification',async()=>{
 const {createClauseAdapter}=require('../modules/qwen-clause.cjs');
 const adapter=createClauseAdapter({fetchImpl:async(_,o)=>{const p=JSON.parse(o.body);return {ok:true,json:async()=>({message:{content:JSON.stringify(Object.fromEntries(p.format.required.map(k=>[k,'Acceptance criteria'])))}})};}});
 const source='Maybe include archive.\nMaybe include indexing.\narchive cannot proceed without indexing.\n\nClient clarification:\nInclude indexing.\n\nClient clarification:\nInclude archive.';
 const raw=await adapter.extract(source);
 assert(raw.records.some(r=>r.evidence==='Include indexing.'&&r.status==='confirmed'&&r.field==='Features'));
 assert(raw.records.some(r=>r.evidence==='Include archive.'&&r.status==='confirmed'&&r.field==='Features'));
 const denied=await adapter.extract(source+'\nNo indexing.');
 assert(!denied.records.some(r=>r.evidence==='Include indexing.'&&r.status==='confirmed'));
});
test('authority and ambiguous prerequisites cannot waive the clarification guard',async()=>{
 const {createClauseAdapter}=require('../modules/qwen-clause.cjs');
 const adapter=createClauseAdapter({fetchImpl:async(_,o)=>{const p=JSON.parse(o.body);return {ok:true,json:async()=>({message:{content:JSON.stringify(Object.fromEntries(p.format.required.map(k=>[k,'Acceptance criteria'])))}})};}});
 for(const relation of ['archive cannot proceed without indexing or consent.','archive cannot proceed without indexing approval.','unknown feature cannot proceed without indexing.']){
  const source='Maybe include archive.\nMaybe include indexing.\n'+relation+'\n\nClient clarification:\nInclude indexing.';
  assert(!(await adapter.extract(source)).records.some(r=>r.evidence==='Include indexing.'&&r.status==='confirmed'));
 }
});
