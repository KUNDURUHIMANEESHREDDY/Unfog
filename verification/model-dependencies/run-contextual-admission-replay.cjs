'use strict';
// Offline replay of already measured semantic model judgments, not new inference.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const assert=require('node:assert/strict'),{score}=require('./qualify-intent.cjs');
const hash=b=>crypto.createHash('sha256').update(b).digest('hex');
const folder=path.join(__dirname,'fixtures');
const bytes=fs.readFileSync(path.join(folder,'owner-intent-broad-20261207-measured.json'));
const digest=hash(bytes);
assert.equal(digest,'f34258baee5697de14ed7c531ceae7fd279ad936ee3a22fd6f766e28a80a1cdd');
const measured=JSON.parse(bytes),sources={};
for(const [file,sha] of Object.entries(measured.hashes)){
 const b=fs.readFileSync(path.join(folder,file));assert.equal(hash(b),sha,file);sources[file]=JSON.parse(b);
}
const groupCases={
 ten:sources['owner-intent-ten-approved.json'].cases,
 prior29:sources['owner-fresh-ten-source.json'].cases.map(c=>({id:c.id,statements:c.lines.map((text,i)=>({id:c.id+'-'+(i+1),text}))})),
 atomic19:sources['owner-public-derived.json'].cases.map((c,i)=>({id:c.id,statements:c.lines.flatMap((text,j)=>{
  const id='DFGT'[i]+(j+1),g=sources['owner-approved-decisions.json'];
  return g.decisions[id]!=='split'?[{id,text}]:g.pending.filter(a=>a.id.startsWith(id)&&a.id.length===id.length+1).map(a=>{assert(text.includes(a.source));return {id:a.id,text:a.source};});
 })})),
 fresh7:sources['intent-public-holdout-20261207.json'].cases
};

// Compare complete application processing with frozen intent predictions projected
// onto exact contained clauses. This is not field-classifier or live model evidence.
const {execFileSync}=require('node:child_process'),os=require('node:os');
const root=path.resolve(__dirname,'../..'),base='565fb47de2f525e3af7586abd9716082f858e1ff';
const dir=process.argv[2];if(!dir)throw Error('NEW_OUTPUT_DIR required');
const old=fs.mkdtempSync(path.join(os.tmpdir(),'unfog-context-baseline-'));
const files=execFileSync('git',['ls-tree','-r','--name-only',base,'modules','engine.js'],{cwd:root,encoding:'utf8'}).trim().split(/\r?\n/).filter(n=>/\.(?:js|cjs|json)$/.test(n));
assert(files.includes('engine.js')&&files.includes('modules/qwen-clause.cjs'));
const labelMap={confirmed:'Features',unclear:'Unclear',context:'Ignore'};
async function evaluate(runtime,statements,labels){
 const {createClauseAdapter,clauses}=require(path.join(runtime,'modules/qwen-clause.cjs'));
 const {analyze}=require(path.join(runtime,'engine.js')),{assess}=require(path.join(runtime,'modules/scopeguard.cjs'));
 const source=statements.map(s=>s.text).join('\n');let start=0;
 const spans=statements.map(s=>{const span=[start,start+s.text.length];start=span[1]+1;return {...s,span};});
 const cs=new Map(clauses(source).map(c=>[c.id,c])),mapping=[];
 const adapter=createClauseAdapter({fetchImpl:async(url,o)=>{
  assert.equal(url,'http://127.0.0.1:11434/api/chat');
  const body=JSON.parse(o.body),input=JSON.parse(body.messages[1].content);
  const answer=Object.fromEntries(input.map(x=>{
   const c=cs.get(x.id);assert(c&&c.text===x.text);
   assert.equal(source.slice(c.start,c.start+c.text.length),c.text);
   const parent=spans.filter(s=>s.span[0]<=c.start&&c.start+c.text.length<=s.span[1]);
   const label=parent.length===1?labelMap[labels[parent[0].id]]:null;
   mapping.push({id:x.id,span:[c.start,c.start+c.text.length],parent:parent.length===1?parent[0].id:null,label:label||'Unclear'});
   return [x.id,label||'Unclear'];
  }));
  return {ok:true,json:async()=>({done_reason:'stop',message:{content:JSON.stringify(answer)}})};
 }});
 const result=analyze(source,(await adapter.extract(source)).records);
 for(const r of result.records)if(r.span)assert.equal(source.slice(...r.span),r.evidence);
 assert.equal(assess(result,{projectId:'contextual-admission-replay',history:[],limit:64}).approvalAutomation,'locked');
 const statuses=Object.fromEntries(spans.map(s=>{const hits=result.records.filter(r=>r.span&&r.span[0]<s.span[1]&&s.span[0]<r.span[1]);return [s.id,hits.some(r=>r.status==='confirmed')?'confirmed':hits.some(r=>r.status==='unclear')?'unclear':'context'];}));
 return {statuses,mapping,records:result.records.filter(r=>r.span)};
}
(async()=>{
 try{
  for(const f of files){const dest=path.join(old,f);fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,execFileSync('git',['show',base+':'+f],{cwd:root,maxBuffer:10*1024*1024}));}
  const report={base,sourceReportSha256:digest,method:'Actual recorded intent labels projected to contained model-dependent clauses; full extraction adapter, engine and ScopeGuard; pre-split atoms; ambiguous mappings abstain; no new inference or field qualification.',independentHumanAcceptance:false,runtimePromotion:false,models:[]};
  for(const model of measured.models.filter(m=>['llama3.2:3b','qwen2.5:3b-instruct'].includes(m.model))){
   const out={model:model.model,digest:model.digest,packets:[]};report.models.push(out);
   for(const p of model.packets){
    const rows=[],cases=[];
    for(const c of p.cases){
     assert.equal(c.status,'completed');const s=groupCases[p.id].find(x=>x.id===c.id);assert(s);
     const before=await evaluate(old,s.statements,c.labels),after=await evaluate(root,s.statements,c.labels);
     cases.push({id:c.id,before,after});
     for(const x of s.statements){const r=p.rows.find(r=>r.id===x.id);if(!r)continue;assert.equal(r.text,x.text);assert.equal(r.actual,c.labels[x.id]);rows.push({...r,raw:r.actual,before:before.statuses[x.id],after:after.statuses[x.id]});}
    }
    assert.equal(rows.length,p.rows.length);
    const summary=k=>score(rows.map(r=>({expected:r.expected,actual:r[k]})));
    const result={id:p.id,ownerApproved:p.ownerApproved,rows,cases,raw:summary('raw'),before:summary('before'),after:summary('after'),changed:rows.filter(r=>r.before!==r.after).map(r=>r.id)};
    out.packets.push(result);console.log(JSON.stringify({model:out.model,packet:p.id,raw:result.raw.correct,before:result.before.correct,after:result.after.correct,oldFP:result.before.falseConfirmations,newFP:result.after.falseConfirmations,changed:result.changed}));
   }
   const rows=out.packets.filter(p=>p.ownerApproved).flatMap(p=>p.rows);assert.equal(rows.length,58);
   out.approved={before:score(rows.map(r=>({expected:r.expected,actual:r.before}))),after:score(rows.map(r=>({expected:r.expected,actual:r.after}))),changed:rows.filter(r=>r.before!==r.after).map(r=>r.id)};
   console.log(JSON.stringify({model:out.model,approved:out.approved}));
  }
  fs.mkdirSync(dir);fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2)+'\n');
 }finally{fs.rmSync(old,{recursive:true,force:true});}
})().catch(e=>{console.error(e.stack);process.exitCode=1;});
