'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createClauseAdapter}=require('../modules/qwen-clause.cjs');
const {analyze,reviewOnly,compile}=require('../engine');
const adapter=createClauseAdapter({fetchImpl:async(_,o)=>{const p=JSON.parse(o.body);return {ok:true,json:async()=>({message:{content:JSON.stringify(Object.fromEntries(p.format.required.map(k=>[k,'Features'])))}})};}});
const source='Build a website.\n\nClient clarification:\nThe budget is INR 16000.';
test('structural headings cannot be confirmed even when the model labels every fragment Features',async()=>{
 const s='Build a website.\n## Requirements:\nFeatures:\nClient clarification:\nThe budget is INR 16000.';
 const {records}=await adapter.extract(s);
 assert(!records.some(r=>/^(?:## Requirements:|Features:|Client clarification:)$/i.test(r.evidence)));
 assert(records.some(r=>r.field==='Budget'&&r.status==='confirmed'));
 assert(records.every(r=>s.slice(...r.span)===r.evidence));
});
test('aggregation excludes a heading even if a semantic adapter emits it',()=>{
 const evidence='Client clarification:',start=source.indexOf(evidence);
 const r=analyze(source,[{field:'Features',status:'confirmed',evidence,span:[start,start+evidence.length],question:null}]);
 assert(!r.records.some(x=>x.evidence===evidence));
 assert(!r.checklist.includes(evidence));
 assert(compile(r).includes(source));
});
test('offline and review-only aggregation do not turn the heading into a question',()=>{
 for(const r of [analyze(source),reviewOnly(source)]){
  assert.equal(r.source,source);
  assert(!r.records.some(x=>x.evidence==='Client clarification:'));
 }
});
test('real content following a colon is retained',async()=>{
 const s='Client clarification: The budget is INR 16000.';
 const {records}=await adapter.extract(s);
 assert(records.some(r=>r.field==='Budget'&&r.status==='confirmed'&&r.evidence.includes('INR 16000')));
 assert.equal(analyze(s,records).source,s);
});
