'use strict';
// Development checkpoint adapter only: never generates gold or certifies acceptance.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const validId=id=>typeof id==='string'&&/^[A-Za-z0-9][A-Za-z0-9_-]{0,100}$/.test(id);
function preparePredictions(packetBytes,manifest,ids,readCheckpoint){
 if(!manifest||sha(packetBytes)!==manifest.packetSha256)throw Error('Packet hash mismatch');
 if(!/^[a-f0-9]{40}$/.test(manifest.stagedTree)||!/^[a-f0-9]{64}$/.test(manifest.modelDigest)||typeof manifest.model!=='string'||!manifest.model.trim())throw Error('Invalid model or revision identity');
 const packet=JSON.parse(packetBytes),sources=new Map();
 if(!Array.isArray(packet.cases))throw Error('Invalid packet cases');
 for(const c of packet.cases){
  if(!validId(c.id)||sources.has(c.id))throw Error('Invalid or duplicate packet case');
  if(typeof c.source!=='string'||!c.source.trim()||sha(c.source)!==c.sourceSha256)throw Error('Source hash mismatch');
  sources.set(c.id,c);
 }
 if(!Array.isArray(ids)||!ids.length||new Set(ids).size!==ids.length)throw Error('Empty or duplicate selected case IDs');
 const cases=ids.map(id=>{
  if(!sources.has(id))throw Error('Unknown selected case');
  const c=sources.get(id),cp=readCheckpoint(id);
  if(!cp)throw Error('Missing checkpoint: '+id);
  if(cp.case!==id||cp.sourceSha256!==c.sourceSha256||cp.stagedTree!==manifest.stagedTree||cp.modelDigest!==manifest.modelDigest)throw Error('Checkpoint identity mismatch: '+id);
  if(!Array.isArray(cp.errors)||!cp.errors.every(e=>typeof e==='string'&&e.trim()))throw Error('Invalid checkpoint errors');
  if(cp.errors.length)return {id,source:c.source,error:cp.errors.join('; ')};
  const r=cp.response?.result;
  if(cp.response?.mode!=='qwen'||cp.response.model!==manifest.model)throw Error('Model identity mismatch: '+id);
  if(r?.source!==c.source)throw Error('Source mismatch: '+id);
  if(!Array.isArray(r.records))throw Error('Missing prediction records');
  const records=[];
  for(const x of r.records){
   if(x.status==='missing'){
    if(x.span!==null||x.evidence!==null)throw Error('Invalid missing evidence');
    continue;
   }
   if(!['confirmed','unclear'].includes(x.status))throw Error('Unknown prediction status');
   if(typeof x.field!=='string'||!x.field.trim()||!Array.isArray(x.span)||x.span.length!==2||!x.span.every(Number.isInteger))throw Error('Invalid evidence record');
   const [a,b]=x.span;
   const split=i=>i>0&&i<c.source.length&&/[\uD800-\uDBFF]/.test(c.source[i-1])&&/[\uDC00-\uDFFF]/.test(c.source[i]);
   if(a<0||b<=a||b>c.source.length||split(a)||split(b)||c.source.slice(a,b)!==x.evidence||!x.evidence.trim())throw Error('Invalid evidence span: '+id);
   records.push({field:x.field,status:x.status,span:[a,b],evidence:x.evidence});
  }
  return {id,source:c.source,records};
 });
 return {scope:'development-only',packetSha256:manifest.packetSha256,stagedTree:manifest.stagedTree,model:manifest.model,modelDigest:manifest.modelDigest,cases};
}
if(require.main===module){
 const [packetFile,checkpointDir,blankFile,outputFile]=process.argv.slice(2);
 if(!packetFile||!checkpointDir||!blankFile||!outputFile)throw Error('Usage: node frozen-predictions.cjs packet.json checkpoints/ blank-review.json output.json');
 const packet=fs.readFileSync(packetFile),manifest=JSON.parse(fs.readFileSync(path.join(checkpointDir,'manifest.json'),'utf8')),blank=JSON.parse(fs.readFileSync(blankFile,'utf8'));
 if(!Array.isArray(blank.cases)||blank.cases.some(c=>c.completed!==false||!Array.isArray(c.records)||c.records.length||!Array.isArray(c.forbidden)||c.forbidden.length))throw Error('Blank review packet required');
 const out=preparePredictions(packet,manifest,blank.cases.map(c=>c.id),id=>JSON.parse(fs.readFileSync(path.join(checkpointDir,id+'.json'),'utf8')));
 for(let i=0;i<out.cases.length;i++)if(out.cases[i].source!==blank.cases[i].source||sha(out.cases[i].source)!==blank.cases[i].sourceHash)throw Error('Review source mismatch');
 fs.writeFileSync(outputFile,JSON.stringify(out,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({scope:out.scope,cases:out.cases.length,errors:out.cases.filter(c=>c.error).length,confirmed:out.cases.reduce((n,c)=>n+(c.records||[]).filter(r=>r.status==='confirmed').length,0),unclear:out.cases.reduce((n,c)=>n+(c.records||[]).filter(r=>r.status==='unclear').length,0),semanticAccuracy:null}));
}
module.exports={preparePredictions};
