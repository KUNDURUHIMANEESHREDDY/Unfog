'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createClauseAdapter}=require('../modules/qwen-clause.cjs'),{analyze}=require('../engine.js'),{assess}=require('../modules/scopeguard.cjs');
async function run(source,label){
 const a=createClauseAdapter({fetchImpl:async(_,o)=>({ok:true,json:async()=>({message:{content:JSON.stringify(Object.fromEntries(JSON.parse(o.body).format.required.map(k=>[k,label])))}})})});
 const r=analyze(source,(await a.extract(source)).records);
 for(const x of r.records)if(x.span)assert.equal(source.slice(...x.span),x.evidence);
 assert.equal(assess(r,{projectId:'design-gate',history:[],limit:64}).approvalAutomation,'locked');return r;
}
const state=(r,s)=>{const hits=r.records.filter(x=>x.evidence===s);return hits.some(x=>x.status==='confirmed')?'confirmed':hits.some(x=>x.status==='unclear')?'unclear':'context';};
const duties=['Address missing checkpoints and checkpoints inconsistent with repository state.','Retain the acceptance criteria section in every specification being migrated.','Phase-one-gated criteria depend on the outputs of phase one.','Address missing records and records inconsistent with database state.','Retain the audit history section in every document being migrated.','Stage-two-gated tests depend on the outputs of stage two.'];
for(const s of duties)test('bounded duty '+s,async()=>assert.equal(state(await run(s,'Ignore'),s),'confirmed'));
for(const s of ['Implementation requires maintainer approval of the design.','Deployment requires sponsor approval of the plan.','Migration depends on owner approval of the design.'])test('approval is not implementation authorization '+s,async()=>assert.equal(state(await run(s,'Features'),s),'unclear'));
for(const s of ['Existing resume sessions reconstruct progress from issue comments and repository changes.','Existing recovery sessions reconstruct state from log entries and database records.'])test('existing behavior context '+s,async()=>assert.equal(state(await run(s,'Features'),s),'context'));
for(const s of ['Maybe retain the audit history section in every document being migrated.','Retain the audit history section in every document being migrated if funding is approved.','Stage-two-gated tests depend on the outputs of stage three.','Optional requirements:\n- Address missing records and records inconsistent with database state.'])test('guarded/invalid frame not promoted '+s,async()=>assert.equal((await run(s,'Ignore')).confirmed.length,0));
test('approval gate and design task stay distinct',async()=>{const s='Produce a design document for a structured checkpoint.\nImplementation requires maintainer approval of the design.';const r=await run(s,'Features');assert.equal(state(r,s.split('\n')[0]),'confirmed');assert.equal(state(r,s.split('\n')[1]),'unclear');});

test('explicit work cancellation still downgrades failure coverage',async()=>{const s=duties[0]+'\nThe client decided not to proceed with this project.';assert.equal(state(await run(s,'Features'),duties[0]),'unclear');});
test('scope inconsistency is not operational failure coverage',async()=>{const s='The checkpoint requirements are inconsistent.';assert.notEqual(state(await run(s,'Features'),s),'confirmed');});
