'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {classifyInvariant}=require('../../modules/directional-dependencies.cjs');
const {analyze}=require('../../engine.js'),{analyzeDependencies}=require('../../modules/dependency-graph.cjs'),{assess}=require('../../modules/scopeguard.cjs');
const [model,expected,dir]=process.argv.slice(2);
if(!model||!expected||!dir)throw Error('usage: model expected packet hash new output dir');
const bytes=fs.readFileSync(path.join(__dirname,'fixtures','directional-synthetic.json')),sha=crypto.createHash('sha256').update(bytes).digest('hex');
if(sha!==expected)throw Error('Frozen packet changed');
const fixture=JSON.parse(bytes),key=x=>JSON.stringify([x.from,[...x.to].sort(),x.mode,x.condition]),unique=xs=>[...new Map(xs.map(x=>[key(x),x])).values()];
const metrics=(tp,fp,fn)=>({tp,fp,fn,precision:tp+fp?tp/(tp+fp):null,recall:tp+fn?tp/(tp+fn):null,f1:2*tp+fp+fn?2*tp/(2*tp+fp+fn):null});
function score(pred,gold){const p=unique(pred),g=new Set(gold.map(key)),ps=new Set(p.map(key));return metrics(p.filter(x=>g.has(key(x))).length,p.filter(x=>!g.has(key(x))).length,gold.filter(x=>!ps.has(key(x))).length);}
const fields=['existing','first','candidate','directional','forward','reverse','consensus','hybrid','grounded'];
(async()=>{
 const tags=await (await fetch('http://127.0.0.1:11434/api/tags',{signal:AbortSignal.timeout(5000)})).json(),digest=tags.models.find(x=>x.name===model)?.digest;
 if(!digest)throw Error('Model not installed');
 fs.mkdirSync(dir,{recursive:false});
 const result={model,digest,sha,labelProvenance:fixture.labelProvenance,rows:[]};
 for(const c of fixture.cases){
  const gold=c.gold.map(([from,to,mode,condition,line])=>({from,to,mode,condition,line}));
  const brief=analyze(c.source),before=JSON.stringify(brief);
  const report=assess(brief,{projectId:'direction-eval',history:[],limit:64});
  const existing=analyzeDependencies(brief).edges.map(e=>({from:e.from,to:[e.to],mode:'all',condition:e.condition||'required',evidence:[e.evidence]}));
  const output=await classifyInvariant(c.source,{model,timeoutMs:15000});
  const candidate=output.groups.flatMap(g=>g.choices),first=output.groups.map(g=>g.choices[0]);
  const forward=Object.values(output.passes[0]?.selected||{}).filter(Boolean),reverse=Object.values(output.passes[1]?.selected||{}).filter(Boolean);
  const sets={existing,first,candidate,directional:output.baseline,forward,reverse,consensus:output.accepted,hybrid:output.hybrid};
  for(const x of candidate){if(x.status!=='review-candidate')throw Error('Non-advisory candidate');for(const e of [...x.evidence,...x.endpointEvidence])if(c.source.slice(...e.span)!==e.text)throw Error('Invalid source span');}
  if(JSON.stringify(brief)!==before||report.approvalAutomation!=='locked')throw Error('Mutation or unlocked approval');
  const grounded=unique(output.hybrid).filter(x=>gold.some(g=>key(x)===key(g)&&x.evidence.some(e=>e.text===c.source.split('\n')[g.line-1])));
  const scores=Object.fromEntries(Object.entries(sets).map(([k,v])=>[k,score(v,gold)]));
  scores.grounded=metrics(grounded.length,unique(output.hybrid).length-grounded.length,gold.length-grounded.length);
  const comparable=output.groups.filter(g=>output.passes.every(p=>Object.hasOwn(p.selected,g.id))&&output.passes.length===2).length;
  const row={id:c.id,gold,existing,output,scores,comparable};
  result.rows.push(row);fs.writeFileSync(path.join(dir,'results.json'),JSON.stringify(result,null,2));
  console.log(JSON.stringify({id:c.id,groups:output.groups.length,comparable,disagreements:output.disagreements,directionConflicts:output.directionConflicts,errors:output.errors,elapsedMs:output.elapsedMs,scores,responses:output.passes.map(p=>p.response)}));
 }
 const latency=result.rows.filter(r=>r.output.modelCalls).map(r=>r.output.elapsedMs).sort((a,b)=>a-b);
 result.summary={cases:result.rows.length,groups:result.rows.reduce((n,r)=>n+r.output.groups.length,0),comparable:result.rows.reduce((n,r)=>n+r.comparable,0),disagreements:result.rows.reduce((n,r)=>n+r.output.disagreements,0),directionConflicts:result.rows.reduce((n,r)=>n+r.output.directionConflicts,0),modelCalls:result.rows.reduce((n,r)=>n+r.output.modelCalls,0),errors:result.rows.reduce((n,r)=>n+r.output.errors.length,0),scores:Object.fromEntries(fields.map(f=>[f,metrics(...['tp','fp','fn'].map(k=>result.rows.reduce((s,r)=>s+r.scores[f][k],0)))])),p50Ms:latency.length?latency[Math.ceil(latency.length*.5)-1]:null,p95Ms:latency.length?latency[Math.ceil(latency.length*.95)-1]:null};
 fs.writeFileSync(path.join(dir,'results.json'),JSON.stringify(result,null,2));console.log('SUMMARY '+JSON.stringify(result.summary));
})().catch(e=>{console.error(e);process.exitCode=1});
