'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createClauseAdapter}=require('../modules/qwen-clause.cjs'),{analyze}=require('../engine.js'),{assess}=require('../modules/scopeguard.cjs');
async function run(source,label='Ignore'){
 const a=createClauseAdapter({fetchImpl:async(_,o)=>({ok:true,json:async()=>({message:{content:JSON.stringify(Object.fromEntries(JSON.parse(o.body).format.required.map(k=>[k,label])))}})})});
 const r=analyze(source,(await a.extract(source)).records);
 for(const x of r.records)if(x.span)assert.equal(source.slice(...x.span),x.evidence);
 assert.equal(assess(r,{projectId:'event-duty',history:[],limit:64}).approvalAutomation,'locked');return r;
}
const positive=[
 'Store the waiting checkpoint before emitting a resumable receipt.',
 'If saving fails, report a non-resumable error and omit the resume target.',
 'If processing panics, record the error and close the telemetry span while preserving the existing recovery behavior.',
 'Persist the workflow checkpoint before returning a continuation token.',
 'Save the session state before sending a resume receipt.',
 'When storage fails, return an error and suppress the continuation link.',
 'If writing fails, log the failure and retain the previous checkpoint.',
 'Assess the responsibilities and boundaries of three opt-in persistence strategies.',
 'Document how completed tasks and historical artifacts would be preserved.'
];
for(const s of positive)test('complete duty survives model abstention: '+s,async()=>assert((await run(s)).confirmed.some(x=>x.evidence===s),s));
for(const s of ['For the proposed inventory, identify which requirements have executable test evidence.','For the tentative dashboard, show usage statistics.','For the unapproved migration, store the checkpoint before emitting a receipt.','For the proposed inventory, save the session state before sending a resume receipt.'])test('proposal-scoped duty cannot inherit confirmation: '+s,async()=>{const r=await run(s,'Features');assert.equal(r.confirmed.length,0);assert(r.unclear.some(x=>x.evidence===s));});
for(const s of ['If funding fails, report an error and omit the resume target.','Maybe store the waiting checkpoint before emitting a receipt.','If saving fails, report an error or omit the resume target.','If saving fails, report an error and omit the resume target if the sponsor agrees.','Store credentials before emitting a resumable receipt.','Example: If saving fails, report an error and omit the resume target.','Optional requirements:\n- Store the waiting checkpoint before emitting a resumable receipt.','Store the waiting checkpoint before emitting a resumable receipt?','Store the waiting checkpoint before emitting a resumable receipt.\nThe client decided not to proceed with this project.'])test('adverse or unsupported frame remains unconfirmed: '+s,async()=>assert.equal((await run(s,'Ignore')).confirmed.length,0));
test('proposal-specific qualification does not withhold independent approved work',async()=>{
 const s='For the proposed inventory, identify which requirements have executable test evidence.\nStore the waiting checkpoint before emitting a resumable receipt.';
 const r=await run(s,'Features');assert.equal(r.confirmed.length,1);assert.equal(r.confirmed[0].evidence,s.split('\n')[1]);
});
