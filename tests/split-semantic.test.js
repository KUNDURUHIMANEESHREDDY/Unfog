'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {analyze}=require('../engine.js'),{assess}=require('../modules/scopeguard.cjs');
const {createSplitFetch,backgroundSpans}=require('../verification/model-dependencies/split-semantic.cjs');
const rows=[{id:'c0',text:'The current service uses a queue.',context:''},{id:'c1',text:'Compare three storage services.',context:''},{id:'c2',text:'Migration requires approval.',context:''}];
const source=rows.map(r=>r.text).join('\n');
const req={model:'qwen3.5:0.8b',format:{required:rows.map(r=>r.id),properties:Object.fromEntries(rows.map(r=>[r.id,{enum:['Features','Unclear','Ignore']}]))},messages:[{role:'system',content:'field prompt'},{role:'user',content:JSON.stringify(rows)}],options:{}};
const intents={c0:'background',c1:'obligation',c2:'provisional'};
const response=x=>({ok:true,json:async()=>({done_reason:'stop',message:{content:JSON.stringify(x)}})});
async function execute(answers){
 const trace=[],seen=[];
 const fetch=createSplitFetch({trace,admit:()=>{},fetchImpl:async(url,opt)=>{assert.equal(url,'http://127.0.0.1:11434/api/chat');seen.push(JSON.parse(opt.body));return response(answers.shift());}});
 const result=JSON.parse((await(await fetch('http://127.0.0.1:11434/api/chat',{body:JSON.stringify(req)})).json()).message.content);
 return {result,trace,seen};
}
test('blind independent intent agreement precedes field selection',async()=>{
 const {result,trace,seen}=await execute([intents,intents,{c1:'Features'}]);
 assert.deepEqual(result,{c0:'Ignore',c1:'Features',c2:'Unclear'});
 assert.equal(seen.length,3);assert.notEqual(seen[0].model,seen[1].model);
 assert.deepEqual(JSON.parse(seen[1].messages[1].content),rows);
 assert.deepEqual(JSON.parse(seen[2].messages[1].content),[rows[1]]);
 assert.equal(trace[0].decisions.c0,'background');
});
test('disagreement never promotes or suppresses a source',async()=>{
 const {result}=await execute([intents,{c0:'obligation',c1:'provisional',c2:'background'}]);
 assert.deepEqual(result,{c0:'Unclear',c1:'Unclear',c2:'Unclear'});
});
test('invalid independent response fails closed',async()=>{
 const {result,trace}=await execute([intents,{c0:'background'}]);
 assert.deepEqual(result,{c0:'Unclear',c1:'Unclear',c2:'Unclear'});assert(trace[0].rejected);
});
test('field rejection cannot promote obligation',async()=>{
 const {result}=await execute([intents,intents,{c1:'Ignore'}]);assert.equal(result.c1,'Unclear');
});
test('default engine retains unresolved omissions',()=>assert(analyze(source,[]).unclear.some(r=>r.evidence===rows[0].text)));
test('opt-in full background span survives fallback and never becomes scope',()=>{
 const bg=[{evidence:rows[0].text,span:[0,rows[0].text.length]}];
 const r=analyze(source,[],bg);assert(!r.records.some(x=>x.evidence===rows[0].text));assert.deepEqual(r.background,bg);assert(r.unclear.some(x=>x.evidence===rows[1].text));assert.equal(assess(r,{projectId:'semantic-experiment',history:[],limit:64}).approvalAutomation,'locked');
});
test('partial, forged, duplicated and overlapping backgrounds rejected',()=>{
 const full={evidence:rows[0].text,span:[0,rows[0].text.length]};
 for(const bg of [[{evidence:'The current',span:[0,11]}],[{...full,evidence:'invented'}],[full,full]])assert.throws(()=>analyze(source,[],bg));
 assert.throws(()=>analyze(source,[{...full,status:'unclear',field:'Features',question:'Review'}],[full]));
});
test('background projection only for exact unambiguous consensus clause and no overlapping record',()=>{
 const c=[{id:'c0',text:rows[0].text,start:0},{id:'c1',text:rows[1].text,start:rows[0].text.length+1}];
 const trace=[{decisions:{c0:'background',c1:'obligation'}}];
 assert.deepEqual(backgroundSpans(source,c,[],trace),[{evidence:rows[0].text,span:[0,rows[0].text.length]}]);
 assert.deepEqual(backgroundSpans(source,c,[{span:[0,5]}],trace),[]);
 assert.deepEqual(backgroundSpans(source,[{...c[0],speaker:'Client'}],[],trace),[]);
 assert.deepEqual(backgroundSpans(source,[{...c[0],text:'The current'}],[],trace),[]);
});
