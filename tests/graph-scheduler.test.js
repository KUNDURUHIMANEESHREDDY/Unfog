'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {analyze,clarificationPlan,compile,reviewOnly}=require('../engine');
const {simulate}=require('../modules/clienttwin.cjs');
function brief(s){const rows=[...s.matchAll(/[^\r\n]+/g)].filter(m=>!m[0].endsWith(':')).map(m=>({field:/^Include /i.test(m[0])?'Features':'Scope uncertainty',status:/^Include /i.test(m[0])?'confirmed':'unclear',evidence:m[0],span:[m.index,m.index+m[0].length],question:/^Include /i.test(m[0])?null:'Clarify '+m[0]}));return analyze(s,rows);}
function plan(s){const b=brief(s),before=JSON.stringify(b),p=clarificationPlan(b);assert.equal(JSON.stringify(b),before);assert.deepEqual(p.active,b.questions);return {b,p};}
const has=(p,n)=>p.rootQuestions.some(q=>q.nodes.includes(n));
const deferred=(p,n)=>p.deferred.some(d=>d.node===n);
test('multi-level optional chain asks only root before unrelated questions',()=>{const {p}=plan('Maybe include reports.\nMaybe include audit.\nMaybe include login.\nreports depends on audit.\naudit depends on login.\nMaybe add search.');assert(has(p,'login'));assert(!has(p,'audit'));assert(!has(p,'reports'));assert(deferred(p,'audit')&&deferred(p,'reports'));assert.equal(p.active[0],p.rootQuestions[0].question);assert(p.active.includes('Clarify Maybe add search.'));assert(!p.active.includes('Clarify Maybe include audit.'));});
test('root confirmation releases next level only',()=>{const {p}=plan('Maybe include reports.\nMaybe include audit.\nInclude login.\nreports depends on audit.\naudit depends on login.');assert(has(p,'audit'));assert(!has(p,'login'));assert(deferred(p,'reports'));assert(!deferred(p,'audit'));});
test('completed chain releases final decision and no stale roots',()=>{const {p}=plan('Maybe include reports.\nInclude audit.\nInclude login.\nreports depends on audit.\naudit depends on login.');assert(has(p,'reports'));assert(!has(p,'audit'));assert(!deferred(p,'reports'));});
test('cycle is one actionable review rather than endless blocked questions',()=>{const {p}=plan('Maybe include audit.\nMaybe include reports.\nMaybe include backup.\naudit depends on reports.\nreports depends on audit.\nbackup depends on reports.');assert.equal(p.rootQuestions.filter(q=>q.kind==='cycle').length,1);assert(deferred(p,'backup'));assert(!has(p,'backup'));});
test('authority and approved condition never activate on role claims',()=>{const {p}=plan('Maybe include reports.\nInclude consent.\nreports only if consent is approved.\nOnly the curator can approve consent.\nCurator: I approve consent.');assert(has(p,'consent'));assert(deferred(p,'reports'));assert(p.rootQuestions.some(q=>q.kind==='authority-review'));});
test('excluded root is not silently reopened',()=>{const {p}=plan('Maybe include reports.\nNo consent.\nreports depends on consent.');assert(p.rootQuestions.some(q=>q.kind==='excluded'&&q.nodes.includes('consent')));assert(deferred(p,'reports'));});
test('evidence exact and export mirrors active questions',()=>{const {p,b}=plan('Maybe include reports.\nMaybe include audit.\nreports depends on audit.');assert(p.rootQuestions.every(q=>q.evidence.length&&q.evidence.every(e=>b.source.slice(...e.span)===e.text)));assert(compile(b).includes(p.rootQuestions[0].question));assert(!compile(b).split('## Questions for the client')[1].includes('Clarify Maybe include reports.'));assert(!simulate(b,{limit:24}).decisions.some(d=>d.evidence==='Maybe include reports.'));});
test('review-only never activates a chain',()=>{const b=reviewOnly('Include login.\nInclude audit.\naudit depends on login.');const p=clarificationPlan(b);assert(deferred(p,'audit'));assert(has(p,'login'));assert(!b.confirmed.length);});


test('branching fan-in and fan-out deduplicates shared roots',()=>{
 const {p}=plan('Maybe include reports.\nMaybe include alerts.\nMaybe include audit.\nMaybe include login.\nMaybe include storage.\nreports depends on audit.\nalerts depends on audit.\naudit depends on login.\naudit depends on storage.');
 assert.deepEqual(p.rootQuestions.flatMap(q=>q.nodes).sort(),['login','storage']);
 assert.deepEqual(p.deferred.filter(d=>d.node).map(d=>d.node).sort(),['alerts','audit','reports']);
 assert(p.deferred.filter(d=>d.node).every(d=>d.blockers.slice().sort().join(',')==='login,storage'));
});
test('multiple branches sharing an approval condition ask one approval question',()=>{
 const {p}=plan('Include consent.\nMaybe include reports.\nMaybe include alerts.\nreports only if consent is approved.\nalerts only if consent is approved.');
 assert.equal(p.rootQuestions.filter(q=>q.kind==='approval').length,1);
 assert(has(p,'consent'));assert(deferred(p,'reports'));assert(deferred(p,'alerts'));
});
test('graph coverage limit emits manual review and does not drop other questions',()=>{
 const {p}=plan(Array.from({length:129},(_,i)=>'feature '+i+' depends on prerequisite '+i+'.').join('\n')+'\nMaybe add search.');
 assert.equal(p.rootQuestions[0].kind,'coverage');
 assert(p.active.includes('Clarify Maybe add search.'));
});
