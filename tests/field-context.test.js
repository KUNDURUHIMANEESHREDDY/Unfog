'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createClauseAdapter}=require('../modules/qwen-clause.cjs');
const {analyze}=require('../engine');
async function run(s,label='Features'){const a=createClauseAdapter({fetchImpl:async(_,o)=>({ok:true,json:async()=>({message:{content:JSON.stringify(Object.fromEntries(JSON.parse(o.body).format.required.map(k=>[k,label])))}})})});const r=analyze(s,(await a.extract(s)).records);assert(r.records.every(x=>x.span===null||s.slice(...x.span)===x.evidence));return r;}
test('work location and equipment arrangements remain source-backed review items, not implementation checklist entries',async()=>{
 const s='The architect must document the interfaces. All work will be completed virtually from the contractors private residence. A government issued device will be shipped to the contractor to complete work and tasks. The work will be task-based and driven by the project leaders.';
 const r=await run(s);
 assert(r.confirmed.some(x=>x.evidence.includes('document the interfaces')));
 for(const v of ['completed virtually','device will be shipped','work will be task-based']){
  assert(!r.confirmed.some(x=>x.evidence.includes(v)),v);
  assert(r.unclear.some(x=>x.evidence.includes(v)),v);
  assert(!r.checklist.some(x=>x.includes(v)),v);
 }
});
test('incumbent system context stops at explicit new scope',async()=>{
 const s='This ARC is a system of document management tools implemented in the Cloud. It integrates with an existing catalogue. ARC also involves the deployment of legacy scanners. The supplier must integrate the new register with the catalogue.';
 const r=await run(s);
 assert(!r.confirmed.some(x=>/It integrates|ARC also involves/.test(x.evidence)));
 assert(r.confirmed.some(x=>x.evidence.includes('must integrate the new register')));
});
test('glued solicitation eligibility is not a product feature and explicit service request survives',async()=>{
 const s='Tendering Procedure: Selective TenderingThis requirement is open only to those qualified suppliers for the following category(ies):One (1) Level 2 Business Architect This bid solicitation is being issued to satisfy the requirement of the authority for Task-Based Informatics Professional Services (TBIPS) under the supply arrangement.';
 const r=await run(s);
 assert(r.confirmed.some(x=>x.field==='Deliverable'&&x.evidence.includes('Task-Based Informatics Professional Services')));
 assert(!r.confirmed.some(x=>/Tendering Procedure|open only to/.test(x.evidence)));
});
test('named service description is separated from glued procurement metadata',async()=>{
 const s='Requirement DetailsTendering Procedure: Selective TenderingThis requirement is open only to qualified suppliers for the following category(ies):Resource Category and Level of Expertise(A.1) Software ArchitectDescription of Work:Professional Services for Software Architecture. Bidders must submit a bid for all resources.';
 const r=await run(s);
 assert(r.confirmed.some(x=>x.field==='Deliverable'&&x.evidence.includes('Professional Services for Software Architecture')));
 assert(!r.confirmed.some(x=>/Tendering Procedure|open only to|Bidders must submit/.test(x.evidence)));
});
test('prior contract cost and bidder evaluation boilerplate are not new project scope',async()=>{
 const r=await run('The contractor must configure backups. Systems under contract No. 12345 for a contract value estimated at $20000 for the period from 2020 to 2023. Under this new solicitation, evaluations will be conducted with fairness in accordance with the evaluation criteria and selection methodology defined in the RFP.');
 assert(!r.confirmed.some(x=>/contract value estimated|evaluations will be conducted/.test(x.evidence)));
 assert(r.confirmed.some(x=>x.evidence.includes('configure backups')));
});
test('system providing a capability is functionality, not content supplied by client',async()=>{
 const r=await run('The system will provide audit reports. The client will provide invoice templates.','Content ownership');
 assert(r.confirmed.some(x=>x.field==='Features'&&x.evidence.includes('system will provide audit reports')));
 assert(r.confirmed.some(x=>x.field==='Content ownership'&&x.evidence.includes('client will provide invoice templates')));
});
test('conditional service description cannot be admitted as a definite deliverable',async()=>{
 const r=await run('Tendering Procedure: Selective TenderingThis requirement is open only to qualified suppliers. Description of Work:Professional Services for Software Architecture if approved.');
 assert(!r.confirmed.some(x=>x.evidence.includes('Professional Services')));
});
