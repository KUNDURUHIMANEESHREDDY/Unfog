'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const {performance}=require('node:perf_hooks');
const {extractSemanticDependencies}=require('../../modules/semantic-dependency-research.cjs');
const {directionalBaseline}=require('../../modules/directional-dependencies.cjs');
const {analyze}=require('../../engine.js'),{assess}=require('../../modules/scopeguard.cjs');
const [expected,dir,mode='new']=process.argv.slice(2);
if(!expected||!dir||!['new','historical'].includes(mode))throw Error('usage: expected packet hash new output dir [new|historical]');
const filename=mode==='historical'?'directional-synthetic.json':'semantic-research-synthetic.json';
const bytes=fs.readFileSync(path.join(__dirname,'fixtures',filename)),sha=crypto.createHash('sha256').update(bytes).digest('hex');
if(sha!==expected)throw Error('Frozen packet changed');
const packet=JSON.parse(bytes);
if(mode==='historical')packet.cases=packet.cases.map(c=>({...c,positive:c.gold.map(([from,to,m,condition])=>[from,to.length===1?to[0]+':'+condition:(m==='any'?'or':'and')+'('+to.map(n=>n+':'+condition).sort().join(',')+')']),conflicts:[]}));
const key=(from,expression)=>JSON.stringify([from,expression]);
const keyOld=c=>key(c.from,c.to.length===1?c.to[0]+':'+c.condition:(c.mode==='any'?'or':'and')+'('+c.to.map(n=>n+':'+c.condition).sort().join(',')+')');
const keyNew=c=>key(c.from,c.expressionKey);
const metrics=(tp,fp,fn)=>({tp,fp,fn,precision:tp+fp?tp/(tp+fp):null,recall:tp+fn?tp/(tp+fn):null,f1:2*tp+fp+fn?2*tp/(2*tp+fp+fn):null});
function score(pred,gold){const p=new Set(pred),g=new Set(gold.map(x=>key(...x)));return metrics([...p].filter(x=>g.has(x)).length,[...p].filter(x=>!g.has(x)).length,[...g].filter(x=>!p.has(x)).length);}
const aggregate=(rows,f)=>metrics(...['tp','fp','fn'].map(k=>rows.reduce((n,r)=>n+r.scores[f][k],0)));
fs.mkdirSync(dir,{recursive:false});const result={sha,labelProvenance:packet.labelProvenance,rows:[]};
for(const c of packet.cases){
 const brief=analyze(c.source),before=JSON.stringify(brief);
 const report=assess(brief,{projectId:'semantic-research',history:[],limit:64});
 const t0=performance.now(),old=directionalBaseline(c.source),oldMs=performance.now()-t0;
 const start=performance.now(),output=extractSemanticDependencies(c.source),elapsedMs=performance.now()-start;
 assert.deepEqual(output,extractSemanticDependencies(c.source));
 assert.equal(JSON.stringify(brief),before);assert.equal(report.approvalAutomation,'locked');assert.equal(output.approvalAutomation,'locked');
 for(const x of [...output.accepted,...output.conflicts,...output.denials]){
  assert(['review-candidate','relationship-conflict','negative-evidence'].includes(x.status));
  for(const ev of [...x.evidence,...x.endpointEvidence,...(x.positiveEvidence||[]),...(x.negativeEvidence||[])])assert.equal(c.source.slice(...ev.span),ev.text);
 }
 for(const r of output.reviews)for(const ev of r.evidence)assert.equal(c.source.slice(...ev.span),ev.text);
 const scores={prior:score(old.accepted.map(keyOld),c.positive),candidate:score(output.accepted.map(keyNew),c.positive),conflicts:score(output.conflicts.map(keyNew),c.conflicts)};
 const row={id:c.id,reference:{positive:c.positive,conflicts:c.conflicts},prior:old.accepted,output,scores,oldMs,elapsedMs};
 result.rows.push(row);fs.writeFileSync(path.join(dir,'results.json'),JSON.stringify(result,null,2));
 console.log(JSON.stringify({id:c.id,scores,reviews:output.reviews.length,positive:output.accepted.map(keyNew),conflicts:output.conflicts.map(keyNew)}));
}
const latency=result.rows.map(r=>r.elapsedMs).sort((a,b)=>a-b);
result.summary={cases:result.rows.length,prior:aggregate(result.rows,'prior'),candidate:aggregate(result.rows,'candidate'),conflicts:aggregate(result.rows,'conflicts'),exactCases:result.rows.filter(r=>['candidate','conflicts'].every(f=>r.scores[f].fp===0&&r.scores[f].fn===0)).length,p50Ms:latency[Math.ceil(latency.length*.5)-1],p95Ms:latency[Math.ceil(latency.length*.95)-1]};
fs.writeFileSync(path.join(dir,'results.json'),JSON.stringify(result,null,2));console.log('SUMMARY '+JSON.stringify(result.summary));
