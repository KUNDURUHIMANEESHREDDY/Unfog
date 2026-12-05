'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {performance}=require('node:perf_hooks');
const {analyze,compile}=require('../../engine');
const {createClauseAdapter}=require('../../modules/qwen-clause.cjs');
const {createBaseline}=require('../../modules/scopedna.cjs');
const {assess}=require('../../modules/scopeguard.cjs');
const root=path.resolve(__dirname,'../..');
const fixtures=[
 {id:'SG01',before:'Build a craft store website. Include search.',after:'Build a craft store website. Include search. Include online payments.',expect:['scope-expansion','open-decision'],forbid:['scope-removal','scope-modification','dependency-impact'],evidence:'Include online payments.'},
 {id:'SG02',before:'Build a booking website. Include login. Include checkout. checkout depends on login.',review:['Build a booking website.','Include login.','Include checkout.'],after:'Build a booking website. Include checkout.',expect:['scope-removal','dependency-impact'],forbid:['scope-expansion','scope-modification'],baselineEvidence:'checkout depends on login.',partial:true},
 {id:'SG03',after:'Build a rehearsal booking website. The deadline is 2027-06-12. The deadline is 2027-07-15.',expect:['baseline-missing','unresolved-conflict'],forbid:['scope-expansion','scope-removal','dependency-impact']},
 {id:'SG04',after:'Build a museum catalogue website. Make it scalable. Assume the client supplies images.',expect:['baseline-missing','open-decision','assumption-review','interpretation-review'],forbid:['scope-expansion','scope-removal','unresolved-conflict']},
 {id:'SG05',before:'Build an inventory dashboard. Budget is INR 18000.',after:'Build an inventory dashboard. Budget is INR 24000.',expect:['scope-modification'],forbid:['scope-expansion','scope-removal','dependency-impact'],evidence:'INR 24000'}
];
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const dir=path.resolve(process.argv[2]||'');
if(process.argv.length!==3||fs.existsSync(dir))throw Error('Supply a new output directory');
fs.mkdirSync(dir,{recursive:true});
const frozen=JSON.stringify(fixtures,null,2)+'\n';fs.writeFileSync(path.join(dir,'fixtures.json'),frozen);
const report={scope:'Five authored development scenarios, synthetic review selections, real upstream Qwen; not independent human acceptance',fixtureSha256:sha(frozen),model:'qwen3.5:0.8b',moduleHashes:Object.fromEntries(['scopeguard.cjs','scopedna.cjs','clienttwin.cjs','ambiguitylab.cjs','qwen-clause.cjs','briefcompiler.js'].map(f=>[f,sha(fs.readFileSync(path.join(root,'modules',f)))])),cases:[]};
const save=()=>fs.writeFileSync(path.join(dir,'results.json'),JSON.stringify(report,null,2)+'\n');
(async()=>{
 const tags=await(await fetch('http://127.0.0.1:11434/api/tags',{signal:AbortSignal.timeout(5000)})).json();report.modelDigest=tags.models.find(m=>m.name===report.model)?.digest;assert(report.modelDigest);
 const adapter=createClauseAdapter({model:report.model});let calls=0;
 async function extract(s){const x=await adapter.extract(s);calls++;return analyze(s,x.records);}
 for(const f of fixtures){
  const row={id:f.id,passed:false};
  try{
   const history=[];
   if(f.before){
    const b=await extract(f.before);row.beforeConfirmed=b.confirmed;
    const selected=f.review?f.review.map(e=>{const hits=b.confirmed.filter(r=>r.evidence===e);assert.equal(hits.length,1,'Reviewed candidate missing: '+e);return hits[0].id;}):b.confirmed.map(r=>r.id);
    history.push(createBaseline(b,{projectId:f.id,reviewedRecordIds:selected,reviewedBy:'synthetic-test-reviewer',reviewedAt:'2026-12-05T12:00:00Z'}));
   }
   const b=await extract(f.after);row.afterConfirmed=b.confirmed;
   const snapshot=JSON.stringify([b,history]),draft=compile(b);
   const t=performance.now(),o=assess(b,{projectId:f.id,history,completeRevision:true,limit:64});row.assessmentMs=performance.now()-t;
   row.risks=o.risks;row.kinds=[...new Set(o.risks.map(r=>r.kind))];row.omitted=o.omitted;
   assert.equal(o.status,'advisory');assert.equal(o.approvalAutomation,'locked');assert.equal(JSON.stringify([b,history]),snapshot);assert.equal(compile(b),draft);
   for(const k of f.expect)assert(row.kinds.includes(k),'Missing '+k);
   for(const k of f.forbid)assert(!row.kinds.includes(k),'Unexpected '+k);
   for(const r of o.risks){assert.equal(r.status,'advisory');for(const e of r.evidence)assert.equal((e.source==='baseline'?history.at(-1).source:b.source).slice(...e.span),e.text);}
   if(f.evidence)assert(o.risks.some(r=>['scope-expansion','scope-modification'].includes(r.kind)&&r.evidence.some(e=>e.source==='current'&&e.text.includes(f.evidence))));
   if(f.baselineEvidence)assert(o.risks.some(r=>r.kind==='dependency-impact'&&r.evidence.some(e=>e.source==='baseline'&&e.text===f.baselineEvidence)));
   if(f.partial){const p=assess(b,{projectId:f.id,history,completeRevision:false});assert(!p.risks.some(r=>['scope-removal','dependency-impact'].includes(r.kind)));assert(p.risks.some(r=>r.kind==='identity-review'));row.partialPassed=true;}
   row.passed=true;
  }catch(e){row.error=e.message;}
  report.cases.push(row);save();console.log(JSON.stringify({id:row.id,passed:row.passed,kinds:row.kinds,assessmentMs:row.assessmentMs,error:row.error,before:row.passed?undefined:row.beforeConfirmed,after:row.passed?undefined:row.afterConfirmed}));
 }
 report.summary={passed:report.cases.filter(r=>r.passed).length,total:fixtures.length,successfulUpstreamAnalyses:calls,maxAssessmentMs:Math.max(...report.cases.map(r=>r.assessmentMs||0))};save();console.log('FINAL '+JSON.stringify(report.summary));if(report.summary.passed!==fixtures.length)process.exitCode=1;
})().catch(e=>{report.fatal=e.message;save();console.error(e);process.exitCode=2});
