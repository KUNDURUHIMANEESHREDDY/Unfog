'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {analyze,compile}=require('../engine');
const {inspect}=require('../modules/ambiguitylab.cjs');
const {assess}=require('../modules/scopeguard.cjs');
const {createClauseAdapter}=require('../modules/qwen-clause.cjs');
const adapter=createClauseAdapter({fetchImpl:async(_,o)=>{const p=JSON.parse(o.body);return {ok:true,json:async()=>({message:{content:JSON.stringify(Object.fromEntries(p.format.required.map(k=>[k,'Features'])))}})};}});
async function modes(s){return [analyze(s),analyze(s,(await adapter.extract(s)).records)];}
for(const s of ['Assuming the client supplies images.','Assumption: the client supplies photos.','Coordinator: We assume the client provides images.']){
 test('shared assumption finding: '+s,async()=>{for(const b of await modes(s)){
  const a=inspect(b).findings.find(x=>x.kind==='unverified-assumption');
  assert(a);assert.equal(s.slice(...a.evidence[0].span),a.evidence[0].text);
  const g=assess(b,{projectId:'p'});assert(g.risks.some(x=>x.kind==='assumption-review'));assert.equal(g.approvalAutomation,'locked');
  assert(!b.confirmed.length);
 }});
}
test('mandatory responsibility is not an assumption finding',async()=>{const s='Staff must assume responsibility for reviewing records.';for(const b of await modes(s))assert(!inspect(b).findings.some(x=>x.kind==='unverified-assumption'));});
for(const s of ['Build a website. Online payments are not approved.','Build a website. No online payments.','Build a website. Do not include payments.','Build a website. Online payments are explicitly excluded.']){
 test('excluded payment provider omitted: '+s,async()=>{for(const b of await modes(s)){
 assert(!b.records.some(x=>x.field==='Payment provider'));assert(!b.questions.some(q=>/payment provider/i.test(q)));assert(!compile(b).includes('Payment provider: To be confirmed'));assert(!assess(b,{projectId:'p'}).risks.some(x=>x.field==='Payment provider'));
 assert(b.unclear.some(x=>/payments/i.test(x.evidence)));
 }});
}
for(const s of ['Build a website. Include online payments.','Build a website. No online payments. Include online payments.','Build a website. Online payments are not approved. Include checkout.','Build a website. Maybe online payments.']){
 test('active or unresolved payment remains reviewable: '+s,async()=>{for(const b of await modes(s))assert(b.records.some(x=>x.field==='Payment provider'));});
}
