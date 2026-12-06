'use strict';
const fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const {extract}=require('../../modules/model-dependencies.cjs');
const {analyze}=require('../../engine.js'),{analyzeDependencies}=require('../../modules/dependency-graph.cjs');
const model=process.argv[2],expected=process.argv[3],dir=process.argv[4];
if(!model||!expected||!dir)throw Error('usage: model expected packet hash output directory');
const file=path.join(__dirname,'fixtures','generative-synthetic.json');
const bytes=fs.readFileSync(file),sha=crypto.createHash('sha256').update(bytes).digest('hex');
if(sha!==expected)throw Error('Frozen source changed');
const fixture=JSON.parse(bytes);
const key=x=>JSON.stringify([x.from,[...x.to].sort(),x.mode,x.condition]);
const unique=xs=>[...new Map(xs.map(x=>[key(x),x])).values()];
const metrics=(tp,fp,fn)=>({tp,fp,fn,precision:tp+fp?tp/(tp+fp):null,recall:tp+fn?tp/(tp+fn):null,f1:2*tp+fp+fn?2*tp/(2*tp+fp+fn):null});
function score(pred,gold){const p=unique(pred),g=new Map(gold.map(x=>[key(x),x])),ps=new Set(p.map(key));return metrics(p.filter(x=>g.has(key(x))).length,p.filter(x=>!g.has(key(x))).length,gold.filter(x=>!ps.has(key(x))).length);}
function aggregate(rows,field){return metrics(...['tp','fp','fn'].map(k=>rows.reduce((s,r)=>s+r[field][k],0)));}
(async()=>{
 const tags=await (await fetch('http://127.0.0.1:11434/api/tags',{signal:AbortSignal.timeout(5000)})).json();
 const digest=tags.models.find(x=>x.name===model)?.digest;
 if(!digest)throw Error('Model not installed');
 fs.mkdirSync(dir,{recursive:false});
 const result={model,digest,sha,labelProvenance:fixture.labelProvenance,rows:[]};
 for(const c of fixture.cases){
  const gold=c.gold.map(([from,to,mode,condition,line])=>({from,to,mode,condition,line}));
  const brief=analyze(c.source);const before=JSON.stringify(brief);
  const baseline=analyzeDependencies(brief).edges.map(e=>({from:e.from,to:[e.to],mode:'all',condition:e.condition||'required'}));
  let output,error=null;
  try{output=await extract(c.source,{model,timeoutMs:45000});}catch(e){error=String(e.message);output={raw:[],accepted:[],rejected:[],elapsedMs:null,modelCalls:0};}
  if(JSON.stringify(brief)!==before)throw Error('Unexpected brief mutation');
  for(const a of output.accepted){if(a.status!=='review-candidate')throw Error('Non-advisory proposal');for(const ev of [...a.evidence,...a.endpointEvidence])if(c.source.slice(...ev.span)!==ev.text)throw Error('Invalid evidence span');}
  const grounded=output.accepted.filter(a=>gold.some(g=>key(a)===key(g)&&a.evidence.some(e=>e.id==='L'+g.line)));
  const row={id:c.id,gold,baseline,output,error,baselineScore:score(baseline,gold),rawScore:score(output.raw,gold),validatedScore:score(output.accepted,gold),groundedScore:metrics(grounded.length,unique(output.accepted).length-grounded.length,gold.length-grounded.length)};
  result.rows.push(row);
  fs.writeFileSync(path.join(dir,'results.json'),JSON.stringify(result,null,2));
  console.log(JSON.stringify({id:c.id,error,elapsedMs:output.elapsedMs,accepted:output.accepted.map(x=>[x.from,x.to,x.mode,x.condition]),rejected:output.rejected.map(x=>x.reason),baseline:row.baselineScore,raw:row.rawScore,validated:row.validatedScore,grounded:row.groundedScore}),'\n');
 }
 const latency=result.rows.map(r=>r.output.elapsedMs).filter(Number.isFinite).sort((a,b)=>a-b);
 result.summary={cases:result.rows.length,errors:result.rows.filter(r=>r.error).length,baseline:aggregate(result.rows,'baselineScore'),raw:aggregate(result.rows,'rawScore'),validated:aggregate(result.rows,'validatedScore'),grounded:aggregate(result.rows,'groundedScore'),p50Ms:latency.length?latency[Math.ceil(latency.length*.5)-1]:null,p95Ms:latency.length?latency[Math.ceil(latency.length*.95)-1]:null,accepted:result.rows.reduce((n,r)=>n+r.output.accepted.length,0),rejected:result.rows.reduce((n,r)=>n+r.output.rejected.length,0)};
 fs.writeFileSync(path.join(dir,'results.json'),JSON.stringify(result,null,2));
 console.log('SUMMARY '+JSON.stringify(result.summary));
})().catch(e=>{console.error(e);process.exitCode=1});
