'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {verifyLabels,createResearchFetch}=require('../verification/model-dependencies/evidence-verifier.cjs');
const rows=[{id:'c0',text:'Compare the storage options.',context:''},{id:'c1',text:'The existing service uses a queue.',context:''}];
const enums=['Features','Acceptance criteria','Unclear','Ignore'];
const answer={c0:{intent:'obligation',label:'Features',evidence:rows[0].text},c1:{intent:'background',label:'Ignore',evidence:rows[1].text}};
test('exact evidence and valid intent/field pair accepted',()=>assert.deepEqual(verifyLabels(rows,enums,answer),{c0:'Features',c1:'Ignore'}));
for(const [name,change] of [
 ['invented evidence',a=>a.c0.evidence='Compare storage options and deploy.'],
 ['partial quotation',a=>a.c0.evidence='storage options'],
 ['unknown id',a=>a.c2=a.c0],
 ['missing id',a=>delete a.c1],
 ['unknown field',a=>a.c0.label='Approved'],
 ['contradictory intent',a=>a.c0.intent='background'],
 ['uncertainty masked as confirmation',a=>a.c0.intent='provisional'],
 ['extra field',a=>a.c0.approved=true]
])test('reject '+name,()=>{const a=structuredClone(answer);change(a);assert.throws(()=>verifyLabels(rows,enums,a));});
test('adapter validates model result and leaves source unchanged',async()=>{
 const body={model:'qwen3.5:0.8b',format:{required:['c0','c1'],properties:{c0:{enum:enums},c1:{enum:enums}}},messages:[{role:'system',content:'original'},{role:'user',content:JSON.stringify(rows)}],options:{}};
 const trace=[];
 const fetch=createResearchFetch({model:'qwen2.5:3b-instruct',mode:'evidence',trace,fetchImpl:async(url,opt)=>{
  assert.equal(url,'http://127.0.0.1:11434/api/chat');const sent=JSON.parse(opt.body);assert.equal(sent.model,'qwen2.5:3b-instruct');assert.deepEqual(JSON.parse(sent.messages[1].content),rows);
  return {ok:true,json:async()=>({done_reason:'stop',message:{content:JSON.stringify(answer)}})};
 }});
 const res=await fetch('http://127.0.0.1:11434/api/chat',{body:JSON.stringify(body)});
 assert.deepEqual(JSON.parse((await res.json()).message.content),{c0:'Features',c1:'Ignore'});assert.equal(trace.length,1);
});
test('malformed evidence fails closed for entire batch',async()=>{
 const trace=[];const fetch=createResearchFetch({model:'qwen2.5:3b-instruct',mode:'evidence',trace,fetchImpl:async()=>({ok:true,json:async()=>({message:{content:'{}'}})})});
 const body={format:{required:['c0','c1'],properties:{c0:{enum:enums},c1:{enum:enums}}},messages:[{role:'system',content:''},{role:'user',content:JSON.stringify(rows)}],options:{}};
 assert.deepEqual(JSON.parse((await (await fetch('http://127.0.0.1:11434/api/chat',{body:JSON.stringify(body)})).json()).message.content),{c0:'Unclear',c1:'Unclear'});assert(trace[0].rejected);
});
