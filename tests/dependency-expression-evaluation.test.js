'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {evaluateDependencyClaims}=require('../modules/dependency-expression-evaluation.cjs');
function run(names,lines,facts=[]){const source=[...names.map(n=>'Client: Maybe include '+n+'.'),...lines].join('\n');const result=evaluateDependencyClaims(source,facts);assert.equal(result.approvalAutomation,'locked');for(const d of result.decisions)for(const e of d.evidence)assert.equal(source.slice(...e.span),e.text);return result;}
const fact=(name,state,condition='required')=>({name,condition,state});
const r=(lines,facts)=>run(['report','audit','login','consent'],lines,facts).decisions.find(x=>x.from==='report');
test('nested conjunction and alternatives use three-valued evaluation',()=>{const lines=['Client: Report requires audit and (login or consent).'];assert.equal(r(lines,[fact('audit','met'),fact('login','blocked'),fact('consent','met')]).state,'conditions-met');assert.equal(r(lines,[fact('audit','met'),fact('login','blocked')]).state,'unresolved');assert.equal(r(lines,[fact('audit','blocked'),fact('login','met')]).state,'blocked');});
test('approval remains unknown even when an asserted fact says met',()=>{const d=r(['Client: Report requires audit is approved.','Vendor: I approve audit.'],[fact('audit','met','approved')]);assert.equal(d.state,'unresolved');});
test('negative relationship is not a negative prerequisite state',()=>{const d=r(['Client: Report does not depend on audit.'],[fact('audit','blocked')]);assert.equal(d.state,'no-positive-claim');});
test('denial of mandatory leaf is entailed by conjunction',()=>{const d=r(['Client: Report requires audit and (login or consent).','Developer: Report does not depend on audit.'],[fact('audit','met'),fact('login','met')]);assert.equal(d.state,'relationship-review');assert.equal(d.conflicts[0].kind,'entailed-denial');assert(d.conflicts[0].positiveEvidence.length&&d.conflicts[0].negativeEvidence.length);});
test('denial of alternative is overlap not entailment',()=>{const d=r(['Client: Report requires audit or login.','Developer: Report does not depend on audit.'],[fact('login','met')]);assert.equal(d.state,'relationship-review');assert.equal(d.conflicts[0].kind,'overlap-review');});
test('joint assertions imply denial even if neither alone implies it',()=>{const d=r(['Client: Report requires audit.','Client: Report requires login.','Developer: Report does not depend on audit and login.']);assert.equal(d.conflicts[0].kind,'entailed-denial');});
test('logically equivalent distributed expressions are detected',()=>{const d=r(['Client: Report requires audit and (login or consent).','Developer: Report does not depend on (audit and login) or (audit and consent).']);assert.equal(d.conflicts[0].kind,'entailed-denial');});
test('unrelated denial does not block positive condition evaluation',()=>{const d=r(['Client: Report requires audit.','Developer: Report does not depend on consent.'],[fact('audit','met')]);assert.equal(d.state,'conditions-met');assert.equal(d.conflicts.length,0);});
test('same identity different qualifier is review not boolean implication',()=>{const d=r(['Client: Report requires audit is approved.','Developer: Report does not depend on audit.']);assert.equal(d.conflicts[0].kind,'qualifier-review');assert.equal(d.state,'relationship-review');});
test('exact conflicts remain review even with met facts',()=>{const d=r(['Client: Report requires audit.','Client: Report does not require audit.'],[fact('audit','met')]);assert.equal(d.state,'relationship-review');assert.equal(d.conflicts[0].kind,'entailed-denial');});
test('conflicting hypothetical facts cannot yield conditions-met',()=>{const d=r(['Client: Report requires audit.'],[fact('audit','met'),fact('audit','blocked')]);assert.equal(d.state,'unresolved');});
test('qualifier facts do not cross satisfy each other',()=>{assert.equal(r(['Client: Report requires audit is included.'],[fact('audit','met')]).state,'unresolved');});
test('unresolved source interpretation prevents optimistic status',()=>{const d=r(['Client: Report requires audit.','Client: Report requires audit or login and consent.'],[fact('audit','met')]);assert.equal(d.state,'source-review');});
test('comparison budget fails closed for large logical groups',()=>{const names=['report',...Array.from({length:13},(_,i)=>'gate '+i)];const d=run(names,['Client: Report requires '+names.slice(1).join(' and ')+'.','Client: Report does not depend on gate 0.']).decisions[0];assert.equal(d.state,'relationship-review');assert.equal(d.conflicts[0].kind,'analysis-limit');});


test('exhaustive three-state truth tables agree with explicit nested expectations',()=>{
 const states=['met','blocked','unknown'];
 // Row order: first gate outermost, second middle, third innermost.
 const expectedAnd=['conditions-met','conditions-met','conditions-met','conditions-met','blocked','unresolved','conditions-met','unresolved','unresolved',...Array(9).fill('blocked'),'unresolved','unresolved','unresolved','unresolved','blocked','unresolved','unresolved','unresolved','unresolved'];
 const expectedOr=[...Array(9).fill('conditions-met'),
  'conditions-met','blocked','unresolved','blocked','blocked','blocked','unresolved','blocked','unresolved',
  'conditions-met',...Array(8).fill('unresolved')];
 let i=0;
 for(const a of states)for(const b of states)for(const c of states){
  const facts=[fact('audit',a),fact('login',b),fact('consent',c)];
  assert.equal(r(['Client: Report requires audit and (login or consent).'],facts).state,expectedAnd[i],JSON.stringify(facts));
  assert.equal(r(['Client: Report requires audit or (login and consent).'],facts).state,expectedOr[i],JSON.stringify(facts));i++;
 }
});
test('multi-stage source changes recompute conditions and keep contradictions unresolved',()=>{
 const {analyze}=require('../engine.js'),{assess}=require('../modules/scopeguard.cjs');
 const initial='Client: Maybe include report.\nClient: Maybe include audit.\nClient: Maybe include login.\nClient: Maybe include consent.\nClient: Report requires audit and (login or consent).';
 const facts=[fact('audit','met'),fact('login','blocked'),fact('consent','met')];
 for(const [source,expected] of [[initial,'conditions-met'],[initial+'\nDeveloper: Report does not require login.','relationship-review'],[initial+'\nDeveloper: Report does not require audit.','relationship-review'],[initial.replace('audit and (login or consent)','audit and login'),'blocked']]){
  const brief=analyze(source),before=JSON.stringify(brief),out=evaluateDependencyClaims(source,facts);
  assert.equal(out.decisions[0].state,expected);
  assert.equal(assess(brief,{projectId:'expression-test',history:[],limit:64}).approvalAutomation,'locked');
  assert.equal(JSON.stringify(brief),before);assert.deepEqual(out,evaluateDependencyClaims(source,facts));
 }
});
test('overlap counterexample proves non-implication without granting eligibility',()=>{
 const d=r(['Client: Report requires audit or login.','Client: Report does not depend on audit.']);
 const c=d.conflicts[0];assert.equal(c.kind,'overlap-review');
 const a=Object.fromEntries(c.counterexample.map(x=>[x.atom.join(':'),x.value]));
 assert.equal(a['audit:required'],false);assert.equal(a['login:required'],true);assert.equal(d.state,'relationship-review');
});
test('invalid hypothetical inputs fail closed',()=>{for(const f of [null,[{name:'audit',condition:'approved',state:'verified'}],Array(161).fill(fact('audit','met'))])assert.throws(()=>evaluateDependencyClaims('Maybe include report.',f),/Invalid hypothetical/);});

test('unchanged frozen application packets cannot activate conditions without hypothetical facts',()=>{
 const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
 const packets=[['semantic-research-synthetic.json','f797ca6a38b2b5ab89bee7bd61cbf55b1509068aa665535a940a956a368e3e61'],['directional-synthetic.json','5d371de1cb2efa15eeb8cadfb5029e3ea1a352ac3294e087dc3f4027fec2afbd']];
 let count=0,conflictCases=0;
 for(const [file,hash] of packets){
  const bytes=fs.readFileSync(path.join(__dirname,'../verification/model-dependencies/fixtures',file));
  assert.equal(crypto.createHash('sha256').update(bytes).digest('hex'),hash);
  for(const c of JSON.parse(bytes).cases){
   const out=evaluateDependencyClaims(c.source);
   assert.equal(out.approvalAutomation,'locked');assert.equal(out.hypothetical,true);
   assert(!out.decisions.some(d=>d.state==='conditions-met'));
   for(const d of out.decisions)for(const e of [...d.evidence,...d.conflicts.flatMap(x=>[...x.positiveEvidence,...x.negativeEvidence])])assert.equal(c.source.slice(...e.span),e.text);
   for(const [from] of c.conflicts||[]){assert.equal(out.decisions.find(d=>d.from===from)?.state,'relationship-review');conflictCases++;}
   count++;
  }
 }
 assert.equal(count,33);assert.equal(conflictCases,4);
});
