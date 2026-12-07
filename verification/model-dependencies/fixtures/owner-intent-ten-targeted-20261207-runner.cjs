'use strict';
const fs=require('node:fs'),crypto=require('node:crypto'),os=require('node:os');
const {runCase,score}=require('./verification/model-dependencies/qualify-intent.cjs');
const free=()=>Math.floor(os.freemem()/1048576);
const path='verification/model-dependencies/fixtures/owner-intent-ten-approved.json';
const bytes=fs.readFileSync(path),hash=crypto.createHash('sha256').update(bytes).digest('hex');
if(hash!=='0061f4bee32c90c26c72bed22b35c65df8b3d1f64136236776aa798b313508e0')throw Error('Frozen packet mismatch');
const p=JSON.parse(bytes);
const configs=[['qwen2.5:3b-instruct',3000,['microsoft-apm','keiko']],['llama3.2:3b',3000,['sure','microsoft-apm','keiko']],['gemma3:4b',4500,['sure','microsoft-apm','keiko']]];
(async()=>{
 const dir='local-data/verification/intent-qualification/targeted-20261207';fs.mkdirSync(dir);
 const tags=await(await fetch('http://127.0.0.1:11434/api/tags',{signal:AbortSignal.timeout(5000)})).json();
 const report={sourceAndApprovalSha256:hash,ownerApproved:true,independentHumanAcceptance:false,runtimePromotion:false,selection:'Only previously missing model-group results. At most 12 seconds of memory recovery checks before each unchanged runCase call.',models:[]};
 const save=()=>fs.writeFileSync(dir+'/report.json',JSON.stringify(report,null,2)+'\n');
 for(const [model,minMiB,ids] of configs){
  const digest=tags.models.find(x=>x.name===model)?.digest;if(!digest)throw Error('Missing model '+model);
  const out={model,minMiB,digest,cases:[],rows:[]};report.models.push(out);
  for(const id of ids){
   const c=p.cases.find(x=>x.id===id),checks=[free()];
   for(let i=0;i<4&&checks.at(-1)<minMiB;i++){await new Promise(r=>setTimeout(r,3000));checks.push(free());}
   const result=await runCase({model,minMiB,statements:c.statements});
   out.cases.push({id,memoryChecks:checks,...result});
   out.rows.push(...c.statements.map(s=>({...s,expected:p.decisions[s.id],actual:result.labels?.[s.id]||result.status})));
   save();console.log(JSON.stringify({model,id,status:result.status,checks,freeMiB:result.freeMiB,elapsedMs:result.elapsedMs,labels:result.labels,error:result.error}));
  }
  out.summary=score(out.rows);save();console.log('SUMMARY '+JSON.stringify({model,...out.summary}));
 }
})().catch(e=>{console.error(e.message);process.exitCode=1});
