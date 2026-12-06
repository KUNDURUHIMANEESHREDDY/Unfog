'use strict';
// Default-runtime acceptance measurement. Structural validation cannot establish human independence.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {isDeepStrictEqual}=require('node:util');
const {validateSourceBatch,exportPacket}=require('../v030/reviewer-core.cjs');
const {assemble}=require('../v020/review-intake.cjs');
const {score}=require('../v019/score-full-briefs.cjs');
const {createClauseAdapter}=require('../../modules/qwen-clause.cjs');
const {analyze}=require('../../engine');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
function preflight(bytes,expected){
 if(!/^[a-f0-9]{64}$/.test(expected)||sha(bytes)!==expected)throw Error('Frozen review bundle hash mismatch');
 const {manifest,reviewA,reviewB,adjudicated}=JSON.parse(bytes);
 if(!Array.isArray(manifest?.cases)||manifest.cases.length<100)throw Error('At least 100 independent acceptance briefs required');
 validateSourceBatch(manifest);
 if(manifest.cases.some(c=>c.split!=='acceptance'))throw Error('Only acceptance split allowed');
 const reviews=[reviewA,reviewB,adjudicated];
 for(const r of reviews)exportPacket(structuredClone(r));
 if(new Set(reviews.map(r=>r.reviewer.trim().toLowerCase())).size!==3)throw Error('Distinct reviewer IDs required');
 const gold=assemble(manifest,reviewA,reviewB,adjudicated);
 const A=new Map(reviewA.cases.map(c=>[c.id,c])),B=new Map(reviewB.cases.map(c=>[c.id,c]));
 for(const c of adjudicated.cases)for(const [name,map] of [['reviewA',A],['reviewB',B]]){
  const r=map.get(c.id);
  if(!isDeepStrictEqual(c[name],{records:r.records,forbidden:r.forbidden}))throw Error('Adjudication comparison changed');
 }
 const classes=new Set(gold.cases.flatMap(c=>[...c.records.map(r=>r.status),...(c.forbidden.length?['forbidden']:[])]));
 if(!['confirmed','unclear','forbidden'].every(x=>classes.has(x)))throw Error('Insufficient decision class coverage');
 return gold;
}
async function evaluate(gold,{adapter=createClauseAdapter({model:'qwen3.5:0.8b'}),onRow=()=>{}}={}){
 score(gold,{cases:[]});
 const predictions={cases:[]};
 for(const c of gold.cases){
  let row;
  try{
   const out=await adapter.extract(c.source);
   if(out.model!==adapter.model||out.admission?.failed||out.semantic?.fallback||!Array.isArray(out.records))throw Error('Incomplete default inference');
   const result=analyze(c.source,out.records);
   const records=result.records.filter(r=>!(r.status==='missing'&&r.span===null&&r.evidence===null));
   row={id:c.id,source:c.source,records,elapsedMs:out.elapsedMs};
   score({cases:[c]},{cases:[row]});
  }catch(e){row={id:c.id,source:c.source,records:[],error:'Inference or evidence validation failed'};}
  predictions.cases.push(row);onRow(row);
 }
 return {predictions,metrics:score(gold,predictions),acceptanceAdmitted:false,requiresExternalHumanVerification:true};
}
async function digest(){
 const res=await fetch('http://127.0.0.1:11434/api/tags',{signal:AbortSignal.timeout(5000)});
 if(!res.ok)throw Error('Local model inventory unavailable');
 const model=(await res.json()).models.find(m=>m.name==='qwen3.5:0.8b');
 if(!model||!model.digest)throw Error('Required local model unavailable');
 return model.digest;
}
async function main(){
 const [file,expected,out]=process.argv.slice(2);
 if(!file||!expected||!out)throw Error('Usage: run-default-acceptance.cjs private-review-bundle.json SHA256 new-private-output-directory');
 const bytes=fs.readFileSync(file),gold=preflight(bytes,expected);
 const root=path.resolve(__dirname,'../..'),dest=path.resolve(out);
 const relative=path.relative(root,dest);
 if(relative===''||(!relative.startsWith('..'+path.sep)&&relative!=='..'&&!path.isAbsolute(relative)))throw Error('Private output must be outside repository');
 const modelDigest=await digest();
 const fileHashes=Object.fromEntries(['modules/qwen-clause.cjs','modules/dialogue-decisions.cjs','modules/briefcompiler.js','engine.js','verification/v019/score-full-briefs.cjs','verification/v020/review-intake.cjs','verification/v030/reviewer-core.cjs','verification/v031/run-default-acceptance.cjs'].map(f=>[f,sha(fs.readFileSync(path.join(root,f)))]));
 fs.mkdirSync(dest,{recursive:false});
 const manifest={bundleHash:expected,model:'qwen3.5:0.8b',modelDigest,fileHashes,status:'running',acceptanceAdmitted:false,requiresExternalHumanVerification:true};
 const write=(name,data)=>fs.writeFileSync(path.join(dest,name),JSON.stringify(data,null,2)+'\n');
 write('manifest.json',manifest);
 const {predictions,metrics}=await evaluate(gold,{onRow:r=>{fs.appendFileSync(path.join(dest,'predictions.jsonl'),JSON.stringify(r)+'\n');console.log('Completed case '+(r.error?'(error)':'(measured)'));}});
 if(await digest()!==modelDigest||Object.entries(fileHashes).some(([f,h])=>sha(fs.readFileSync(path.join(root,f)))!==h))throw Error('Runtime or model changed during measurement');
 write('predictions.json',predictions);write('metrics.json',metrics);
 manifest.status='measured';write('manifest.json',manifest);
 console.log(JSON.stringify({cases:metrics.cases,errors:metrics.errors,forbidden:metrics.forbidden,confirmed:metrics.counts.confirmed,structuralGate:metrics.structuralGate,acceptanceAdmitted:false,requiresExternalHumanVerification:true}));
 process.exitCode=metrics.structuralGate?0:1;
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=2;});
module.exports={preflight,evaluate};
