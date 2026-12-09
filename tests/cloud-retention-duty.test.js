'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createClauseAdapter}=require('../modules/qwen-clause-llama-candidate.cjs');
const make=()=>createClauseAdapter({model:'qwen2.5:0.5b-instruct-q4_0',fetchImpl:async(url,opt)=>{const p=JSON.parse(opt.body);return Response.json({message:{content:JSON.stringify(Object.fromEntries(p.format.required.map(id=>[id,'Unclear'])))},done_reason:'stop'});}});
test('bounded explicit retention obligations survive a weak classifier',async()=>{
 for(const source of ['The system must retain repair histories for 12 months.','The portal shall store equipment logs for 30 days.','The application must preserve audit records for at least 2 years.']){
  const r=await make().extract(source);assert.equal(r.records.filter(x=>x.status==='confirmed').length,1,source);assert.equal(r.records[0].evidence,source);
 }
});
test('retention safeguards preserve conditions, withdrawals and negations',async()=>{
 for(const source of ['The system must retain repair histories for 12 months if approved.','The portal shall store proposed records for 30 days.','The application must not retain audit records for 2 years.','The system must retain repair histories for 12 months.\nDo not retain repair histories for 12 months.']){
  const r=await make().extract(source);assert.equal(r.records.filter(x=>x.status==='confirmed').length,0,source);
 }
});
test('retention conflict is order invariant and object specific',async()=>{
 const duty='The portal must retain equipment logs for 30 days.';
 const denial='The system must not retain equipment logs for 30 days.';
 for(const source of [duty+'\n'+denial,denial+'\n'+duty,duty+'\nDo not retain equipment logs.']){
  const r=await make().extract(source);assert.ok(!r.records.some(x=>x.evidence===duty&&x.status==='confirmed'),source);
 }
 const r=await make().extract(duty+'\nDo not retain customer photos.');
 assert.ok(r.records.some(x=>x.evidence===duty&&x.status==='confirmed'));
});
