'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createClauseAdapter}=require('../modules/qwen-clause.cjs');
const adapter=createClauseAdapter({fetchImpl:async(_,o)=>{const p=JSON.parse(o.body);return {ok:true,json:async()=>({message:{content:JSON.stringify(Object.fromEntries(p.format.required.map(k=>[k,'Features'])))}})};}});
test('explicit unverified assumption cannot become confirmed scope',async()=>{
 const source='Assume the department supplies equipment photos.';
 const r=await adapter.extract(source);
 console.log(JSON.stringify(r.records));
 assert(r.records.some(x=>x.status==='unclear'&&x.evidence===source));
 assert(!r.records.some(x=>x.status==='confirmed'));
});
const {analyze}=require('../engine');
for(const source of ['Assume the client supplies photos.','We assume the client will provide data.','Assuming the client provides images.','Assumption: the client supplies photos.']){
 test('assumption is review-only in both modes: '+source,async()=>{
  const r=await adapter.extract(source);
  assert(r.records.some(x=>x.status==='unclear'&&x.evidence===source));
  assert(!r.records.some(x=>x.status==='confirmed'));
  assert.equal(analyze(source).confirmed.length,0);
 });
}
test('explicit ownership and duty to assume responsibility stay confirmed',async()=>{
 const s='The client supplies photos. Staff must assume responsibility for reviewing records.';
 const r=await adapter.extract(s);
 assert(r.records.some(x=>x.status==='confirmed'&&x.field==='Content ownership'));
 assert(r.records.some(x=>x.status==='confirmed'&&x.evidence.includes('assume responsibility')));
 assert(analyze(s).confirmed.some(x=>x.field==='Content ownership'));
});
test('speaker attribution is preserved on assumptions',async()=>{
 const s='Coordinator: Assume the department supplies equipment photos.';
 const r=await adapter.extract(s);
 assert(r.records.some(x=>x.status==='unclear'&&x.speaker==='Coordinator'&&s.slice(...x.span)===x.evidence));
 assert(!r.records.some(x=>x.status==='confirmed'));
});
