'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createClauseAdapter}=require('../modules/qwen-clause-llama-candidate.cjs');
const make=()=>createClauseAdapter({model:'qwen2.5:0.5b-instruct-q4_0',fetchImpl:async(url,opt)=>{const p=JSON.parse(opt.body);return Response.json({message:{content:JSON.stringify(Object.fromEntries(p.format.required.map(id=>[id,'Unclear'])))},done_reason:'stop'});}});
test('email framing is not scope, bounded retail obligations survive a weak model',async()=>{
 const source='Hi team,\nRetailers must browse the wholesale catalog.\nBuyers must submit purchase orders.\nThanks,';
 const r=await make().extract(source);assert.deepEqual(r.records.filter(x=>x.status==='confirmed').map(x=>x.evidence),['Retailers must browse the wholesale catalog.','Buyers must submit purchase orders.']);assert.ok(!r.records.some(x=>/^(Hi team|Thanks)/.test(x.evidence)));
});
test('conditional, tentative and adverse clauses do not become forced positive retail duties',async()=>{
 for(const source of ['Retailers must browse the wholesale catalog if approval is granted.','Buyers must submit purchase orders after approval.','Retailers must browse the proposed catalog.','Buyers must not submit purchase orders.']){
  const r=await make().extract(source);assert.equal(r.records.filter(x=>x.status==='confirmed').length,0,source);
 }
});