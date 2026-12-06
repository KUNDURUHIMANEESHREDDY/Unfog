'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {classifyCandidates}=require('../../modules/model-dependencies.cjs');
const {analyze}=require('../../engine.js'),{analyzeDependencies}=require('../../modules/dependency-graph.cjs'),{assess}=require('../../modules/scopeguard.cjs');
const [model,expected,dir]=process.argv.slice(2);
if(!model||!expected||!dir)throw Error('usage: model expected packet hash new output dir');
const bytes=fs.readFileSync(path.join(__dirname,'fixtures','bounded-synthetic.json')),sha=crypto.createHash('sha256').update(bytes).digest('hex');
if(sha!==expected)throw Error('Frozen packet changed');
const fixture=JSON.parse(bytes),key=x=>JSON.stringify([x.from,[...x.to].sort(),x.mode,x.condition]),unique=xs=>[...new Map(xs.map(x=>[key(x),x])).values()];
const metrics=(tp,fp,fn)=>({tp,fp,fn,precision:tp+fp?tp/(tp+fp):null,recall:tp+fn?tp/(tp+fn):null,f1:2*tp+fp+fn?2*tp/(2*tp+fp+fn):null});
function score(pred,gold){const p=unique(pred),g=new Set(gold.map(key)),ps=new Set(p.map(key));return metrics(p.filter(x=>g.has(key(x))).length,p.filter(x=>!g.has(key(x))).length,gold.filter(x=>!ps.has(key(x))).length);}
function aggregate(rows,field){return metrics(...['tp','fp','fn'].map(k=>rows.reduce((s,r)=>s+r[field][k],0)));}
(async()=>{
 const tags=await (await fetch('http://127.0.0.1:11434/api/tags',{signal:AbortSignal.timeout(5000)})).json(),digest=tags.models.find(x=>x.name===model)?.digest;
 if(!digest)throw Error('Model not installed');
 fs.mkdirSync(dir,{recursive:false});
 const result={model,digest,sha,labelProvenance:fixture.labelProvenance,rows:[]};
 for(const c of fixture.cases){
  const gold=c.gold.map(([from,to,mode,condition,line])=>({from,to,mode,condition,line}));
  const brief=analyze(c.source),before=JSON.stringify(brief);
  const report=assess(brief,{projectId:'bounded-eval',history:[],limit:64});
  const baseline=analyzeDependencies(brief).edges.map(e=>({from:e.from,to:[e.to],mode:'all',condition:e.condition||'required',evidence:[e.evidence]}));
  const output=await classifyCandidates(c.source,{model,timeoutMs:15000});
  const candidates=output.groups.flatMap(g=>g.choices),first=output.groups.map(g=>g.choices[0]);
  const hybrid=unique([...baseline,...output.accepted]);
  for(const x of candidates){if(x.status!=='review-candidate')throw Error('Non-advisory candidate');for(const e of [...x.evidence,...x.endpointEvidence])if(c.source.slice(...e.span)!==e.text)throw Error('Invalid source span');}
  if(JSON.stringify(brief)!==before||report.approvalAutomation!=='locked')throw Error('Mutation or unlocked approval');
  const grounded=hybrid.filter(x=>gold.some(g=>key(x)===key(g)&&x.evidence.some(e=>e.text===c.source.split('\n')[g.line-1])));
  const row={id:c.id,gold,baseline,output,hybrid,baselineScore:score(baseline,gold),firstScore:score(first,gold),candidateScore:score(candidates,gold),modelScore:score(output.accepted,gold),hybridScore:score(hybrid,gold),groundedScore:metrics(grounded.length,hybrid.length-grounded.length,gold.length-grounded.length)};
  result.rows.push(row);fs.writeFileSync(path.join(dir,'results.json'),JSON.stringify(result,null,2));
  console.log(JSON.stringify({id:c.id,groups:output.groups.length,choices:candidates.length,response:output.response,errors:output.errors,elapsedMs:output.elapsedMs,baseline:row.baselineScore,first:row.firstScore,model:row.modelScore,hybrid:row.hybridScore,grounded:row.groundedScore,accepted:output.accepted.map(x=>[x.from,x.to,x.mode,x.condition])}));
 }
 const latency=result.rows.filter(r=>r.output.modelCalls).map(r=>r.output.elapsedMs).sort((a,b)=>a-b);
 result.summary={cases:result.rows.length,groups:result.rows.reduce((n,r)=>n+r.output.groups.length,0),modelCalls:result.rows.reduce((n,r)=>n+r.output.modelCalls,0),errors:result.rows.reduce((n,r)=>n+r.output.errors.length,0),baseline:aggregate(result.rows,'baselineScore'),first:aggregate(result.rows,'firstScore'),candidate:aggregate(result.rows,'candidateScore'),model:aggregate(result.rows,'modelScore'),hybrid:aggregate(result.rows,'hybridScore'),grounded:aggregate(result.rows,'groundedScore'),p50Ms:latency.length?latency[Math.ceil(latency.length*.5)-1]:null,p95Ms:latency.length?latency[Math.ceil(latency.length*.95)-1]:null};
 fs.writeFileSync(path.join(dir,'results.json'),JSON.stringify(result,null,2));console.log('SUMMARY '+JSON.stringify(result.summary));
})().catch(e=>{console.error(e);process.exitCode=1});
