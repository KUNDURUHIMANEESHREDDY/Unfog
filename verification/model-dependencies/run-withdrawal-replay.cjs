'use strict';
// Offline replay of already measured semantic model judgments, not new inference.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const assert=require('node:assert/strict'),{score}=require('./qualify-intent.cjs');
const matcher=require('../../modules/contradiction-matcher.cjs'),{reconcile}=require('../../modules/qwen-clause.cjs');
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
function project(statements,labels,old){
 const source=statements.map(s=>s.text).join('\n');
 let start=0;
 const records=statements.flatMap(s=>{const span=[start,start+s.text.length];start=span[1]+1;const status=labels[s.id];assert(['confirmed','unclear','context'].includes(status));
  return status==='context'?[]:[{id:s.id,evidence:s.text,span,status,field:'Features',question:status==='unclear'?'Review source decision.':null}];
 });
 const patched=matcher.candidateIdentity;
 // The only production reconciliation change is replacing identity with candidateIdentity.
 // Substitute the prior matcher at this seam in the same process to isolate that change.
 try{if(old)matcher.candidateIdentity=matcher.identity;reconcile(source,records);}
 finally{matcher.candidateIdentity=patched;}
 for(const r of records)assert.equal(source.slice(...r.span),r.evidence);
 return Object.fromEntries(statements.map(s=>[s.id,records.find(r=>r.id===s.id)?.status||'context']));
}
const report={sourceReportSha256:digest,method:'Frozen actual model statuses projected into Features records, with pre-split atoms. Reconciliation-only counterfactual (old candidate identity versus new); no extraction, field or live inference claim.',independentHumanAcceptance:false,runtimePromotion:false,models:[]};
for(const model of measured.models.filter(m=>['llama3.2:3b','qwen2.5:3b-instruct'].includes(m.model))){
 const out={model:model.model,digest:model.digest,packets:[]};report.models.push(out);
 for(const p of model.packets){
  const rows=[];
  for(const c of p.cases){
   assert.equal(c.status,'completed');const s=groupCases[p.id].find(x=>x.id===c.id);assert(s);
   const before=project(s.statements,c.labels,true),after=project(s.statements,c.labels,false);
   for(const x of s.statements){const r=p.rows.find(r=>r.id===x.id);if(!r)continue;assert.equal(r.text,x.text);assert.equal(r.actual,c.labels[x.id]);
    assert(after[x.id]===before[x.id]||(before[x.id]==='confirmed'&&after[x.id]==='unclear'),'Unexpected promotion or status change');
    rows.push({...r,raw:r.actual,before:before[x.id],after:after[x.id]});
   }
  }
  assert.equal(rows.length,p.rows.length);
  const summary=k=>score(rows.map(r=>({expected:r.expected,actual:r[k]})));
  const result={id:p.id,ownerApproved:p.ownerApproved,rows,raw:summary('raw'),before:summary('before'),after:summary('after'),changed:rows.filter(r=>r.before!==r.after).map(r=>r.id)};
  out.packets.push(result);console.log(JSON.stringify({model:out.model,packet:p.id,total:rows.length,raw:result.raw.correct,before:result.before.correct,after:result.after.correct,oldFP:result.before.falseConfirmations,newFP:result.after.falseConfirmations,changed:result.changed}));
 }
 const rows=out.packets.filter(p=>p.ownerApproved).flatMap(p=>p.rows);assert.equal(rows.length,58);
 out.approved={raw:score(rows.map(r=>({expected:r.expected,actual:r.raw}))),before:score(rows.map(r=>({expected:r.expected,actual:r.before}))),after:score(rows.map(r=>({expected:r.expected,actual:r.after}))),changed:rows.filter(r=>r.before!==r.after).map(r=>r.id)};
 console.log(JSON.stringify({model:out.model,approved:out.approved}));
}
const dir=process.argv[2];if(!dir)throw Error('NEW_OUTPUT_DIR required');fs.mkdirSync(dir);fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2)+'\n');
