'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {performance}=require('node:perf_hooks');
const {analyze,compile}=require('../../engine');
const {createClauseAdapter}=require('../../modules/qwen-clause.cjs');
const {createBaseline,compare}=require('../../modules/scopedna.cjs');
const root=path.resolve(__dirname,'../..');
const fixtures=[
 {id:'SD01',domain:'Repair workshop',before:'Build a repair booking website. Include notifications.',after:'Include notifications. Build a repair booking website.',review:[['Deliverable','Build a repair booking website.'],['Features','Include notifications.']],expected:{unchanged:2,additions:0,removals:0,modifications:0,unresolved:0,dependencies:0}},
 {id:'SD02',domain:'Local craft shop',before:'Build a craft store website. Include search.',after:'Build a craft store website. Include search. Include online payments.',review:[['Deliverable','Build a craft store website.'],['Features','Include search.']],expected:{unchanged:2,additions:1,removals:0,modifications:0,unresolved:0,dependencies:0},addition:'Include online payments.'},
 {id:'SD03',domain:'Museum catalogue',before:'Build a museum catalogue website. Include notifications.',after:'Build a museum catalogue website.',review:[['Deliverable','Build a museum catalogue website.'],['Features','Include notifications.']],expected:{unchanged:1,additions:0,removals:1,modifications:0,unresolved:0,dependencies:0},removal:'Include notifications.'},
 {id:'SD04',domain:'Workshop inventory',before:'Build an inventory dashboard. Budget is INR 18000.',after:'Build an inventory dashboard. Budget is INR 24000.',review:[['Deliverable','Build an inventory dashboard.'],['Budget','INR 18000']],expected:{unchanged:1,additions:0,removals:0,modifications:1,unresolved:0,dependencies:0},modification:'INR 24000'},
 {id:'SD05',domain:'Member booking portal',before:'Build a booking website. Include login. Include checkout.',after:'Build a booking website. Include login. Include checkout. checkout depends on login.',review:[['Deliverable','Build a booking website.'],['Features','Include login.'],['Features','Include checkout.']],expected:{unchanged:3,additions:0,removals:0,modifications:0,unresolved:0,dependencies:1},dependency:['Include checkout.','Include login.']}
];
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const out=path.resolve(process.argv[2]||'');
if(process.argv.length!==3||fs.existsSync(out))throw Error('Use a new output directory');
fs.mkdirSync(out,{recursive:true});
const frozen=JSON.stringify(fixtures,null,2)+'\n';fs.writeFileSync(path.join(out,'fixtures.json'),frozen);
const report={scope:'Five assistant-authored revision pairs, explicit simulated test reviews; real upstream Qwen and deterministic ScopeDNA; not human acceptance',model:'qwen3.5:0.8b',fixtureSha256:sha(frozen),moduleSha256:sha(fs.readFileSync(path.join(root,'modules/scopedna.cjs'))),adapterSha256:sha(fs.readFileSync(path.join(root,'modules/qwen-clause.cjs'))),cases:[]};
const save=()=>fs.writeFileSync(path.join(out,'results.json'),JSON.stringify(report,null,2)+'\n');
(async()=>{
 const tags=await(await fetch('http://127.0.0.1:11434/api/tags',{signal:AbortSignal.timeout(5000)})).json();
 report.modelDigest=tags.models.find(m=>m.name===report.model)?.digest;assert(report.modelDigest);
 const adapter=createClauseAdapter({model:report.model});let calls=0;
 async function extract(s){const x=await adapter.extract(s);calls++;return analyze(s,x.records);}
 for(const f of fixtures){
  const row={id:f.id,passed:false};
  try{
   const a=await extract(f.before),n=await extract(f.after);
   row.beforeConfirmed=a.confirmed;row.afterConfirmed=n.confirmed;
   const ids=f.review.map(([field,evidence])=>{const hits=a.confirmed.filter(r=>r.field===field&&r.evidence.includes(evidence));assert.equal(hits.length,1,'Reviewed candidate missing or ambiguous: '+field+' '+evidence);return hits[0].id;});
   const base=createBaseline(a,{projectId:f.id,reviewedRecordIds:ids,reviewedBy:'synthetic-test-reviewer',reviewedAt:'2026-12-05T12:00:00Z'});
   const snapshot=JSON.stringify(base),draft=compile(n),source=JSON.stringify(n);
   const t=performance.now(),d=compare(base,n,{projectId:f.id,completeRevision:true});row.comparisonMs=performance.now()-t;
   row.comparison=d;row.counts=Object.fromEntries(['unchanged','additions','removals','modifications','unresolved','dependencies'].map(k=>[k,d[k].length]));
   assert.equal(JSON.stringify(base),snapshot);assert.equal(JSON.stringify(n),source);assert.equal(compile(n),draft);
   for(const [k,v] of Object.entries(f.expected))assert.equal(row.counts[k],v,'Unexpected '+k);
   for(const k of ['additions','removals','modifications','dependencies'])assert(d[k].every(x=>x.status==='proposed'));
   if(f.addition)assert(d.additions.some(x=>x.after.evidence===f.addition));
   if(f.removal)assert(d.removals.some(x=>x.before.evidence===f.removal));
   if(f.modification){assert(d.modifications[0].after.evidence.includes(f.modification));assert.equal(d.modifications[0].requirementId,base.requirements.find(x=>x.field==='Budget').id);}
   if(f.dependency){const e=d.dependencies[0];assert.equal(base.requirements.find(x=>x.id===e.from).evidence,f.dependency[0]);assert.equal(base.requirements.find(x=>x.id===e.to).evidence,f.dependency[1]);assert.equal(n.source.slice(...e.span),e.evidence);assert.equal(d.removals.length+d.modifications.length,0);}
   row.passed=true;
  }catch(e){row.error=e.message;}
  report.cases.push(row);save();console.log(JSON.stringify({id:row.id,passed:row.passed,counts:row.counts,error:row.error,before:row.passed?undefined:row.beforeConfirmed,after:row.passed?undefined:row.afterConfirmed}));
 }
 report.summary={passed:report.cases.filter(r=>r.passed).length,total:fixtures.length,successfulUpstreamAnalyses:calls,maxComparisonMs:Math.max(...report.cases.map(r=>r.comparisonMs||0))};save();console.log('FINAL '+JSON.stringify(report.summary));if(report.summary.passed!==5)process.exitCode=1;
})().catch(e=>{report.fatal=e.message;save();console.error(e);process.exitCode=2});
