'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {createClauseAdapter}=require('../../modules/qwen-clause.cjs'),{analyze}=require('../../engine.js'),{assess}=require('../../modules/scopeguard.cjs');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const [mode,dir]=process.argv.slice(2);
const config={
 regression:['owner-fresh-ten-source.json','40b30f5a92970e90fe2c0afc42dafedbb044a2580377e0599105c70368d1728c','owner-fresh-ten-proposed.json','f36379a0ce50d32414a9bd10188124020baea64331df4292aead0da2e09442ac'],
 fresh:['work-scope-fresh-source.json','effffaea5fad4608bdb8ed54318ec41c2a7299ca45f4402b810bcf5cab3e96c6','work-scope-fresh-proposed.json','5d7b5d14a247c5da96e0594b697906d6c8a6839416c0c5e21cfa6e9ad17b8fd4'],
 maintenance:['maintenance-duty-fresh-source.json','5377545eabd098a71c05be06a6d717d21058014103ab4da90fd7ddf24a2a4054','maintenance-duty-fresh-proposed.json','0d57ed9921b55a2f6f8700025fc47f5e4d999189439f35709738cc41d975277c'],
 persistence:['persistence-duty-fresh-source.json','ba79ba9f076a1823d56918693343549022a64ef62bf3a23771b64f0957c3f8b5','persistence-duty-fresh-proposed.json','f2ca948f88af6f11d0eab55a0e2c22684edc86dc369edb62985c137da92c83d8'],
 persistence2:['persistence-duty-holdout2-source.json', 'a34cc2da9aa246bd71054a92f2a675e82e1b296ec0e4d6ad059168cf332b2d38', 'persistence-duty-holdout2-proposed.json', '54384272882bf41e41798a6de3edb5fc102beb3353bb693457ed35cadf85c504'],
 event:['event-duty-fresh-source.json','d8da367c8172d0044edb4fa7239ba8f215876edaaebbb4090060e5dcabc513b9','event-duty-fresh-proposed.json','0b7c51c95fcd34e6c3cda5d380df63e8da869043ecd5e7305e2e08197c29ec03'],
 discourse:['discourse-order-fresh-source.json','32e8533970f8536511c878f7b41b3e889255c87f0c5382e72e687df2b070083d','discourse-order-fresh-proposed.json','f9368396882181ca87783be83bbd39d11435374cd194e3ea6f8dcbff92389cbf'],
 nonlocal:['nonlocal-reference-fresh-source.json','ec162d0c559778be1caaf8ee565870b66af77bb1443f56ec1bc1a7fdc8c436dd','nonlocal-reference-fresh-proposed.json','a4adeec695095efe4077b0c8dc3b014557f447ea7e25e8bac9962caf4ba542fc'],
 design:['design-gate-fresh-source.json','1d9a59aa8f94ef26b511beb8ee57235191a24b9a2359c8a194c518ea7364aea1','design-gate-fresh-proposed.json','06543119601faa354d9040b78f51d69b8376b6140205327bebfe1040f1ba4abd']
};
if(!Object.hasOwn(config,mode)||!dir)throw Error('usage: regression|fresh|maintenance|persistence|persistence2|event|discourse|nonlocal|design NEW_OUTPUT_DIR');
const [sf,sh,gf,gh]=config[mode],read=f=>fs.readFileSync(path.join(__dirname,'fixtures',f));
const sourceBytes=read(sf),goldBytes=read(gf);
if(sha(sourceBytes)!==sh||sha(goldBytes)!==gh)throw Error('Frozen source or proposed reference hash mismatch');
const s=JSON.parse(sourceBytes),g=JSON.parse(goldBytes);
if(g.ownerApproved!==false)throw Error('Expected provisional, owner-pending reference');
const approvalBytes=mode==='regression'?read('owner-fresh-ten-approval.json'):null;
const approval=approvalBytes?JSON.parse(approvalBytes):null;
if(approval&&(sha(approvalBytes)!=='77a0b69184e27e9a8043988c88d518b3007b770d2c92a43f68062e5a606a5ab2'||approval.sourceSha256!==sh||approval.referenceSha256!==gh||approval.approvedDecisionCount!==29||approval.ownerApproved!==true||approval.independentHumanAcceptance!==false||approval.mode!=='owner-reviewed-development'))throw Error('Owner approval mismatch');
const expectedIds=s.cases.flatMap(c=>c.lines.map((_,i)=>c.id+'-'+(i+1)));
const states=['confirmed','unclear','context'];
if(Object.keys(g.decisions).length!==expectedIds.length||expectedIds.some(id=>!states.includes(g.decisions[id])))throw Error('Invalid proposed labels');
const adapter=createClauseAdapter({model:'qwen3.5:0.8b'});
const files=['modules/contradiction-matcher.cjs','modules/qwen-clause.cjs','modules/briefcompiler.js','modules/document-intent.cjs','engine.js','modules/scopeguard.cjs'];
const hashes=()=>Object.fromEntries(files.map(f=>[f,sha(fs.readFileSync(path.resolve(__dirname,'../..',f)))]));
(async()=>{
 const tags=await(await fetch('http://127.0.0.1:11434/api/tags',{signal:AbortSignal.timeout(5000)})).json();
 const digest=tags.models.find(m=>m.name===adapter.model)?.digest;if(!digest)throw Error('Required model missing');
 fs.mkdirSync(dir,{recursive:false});
 const report={mode,sourceHash:sh,proposedHash:gh,model:adapter.model,modelDigest:digest,runtimeHashes:hashes(),ownerApproved:!!approval,approvalHash:approvalBytes?sha(approvalBytes):null,independentHumanAcceptance:false,cases:[],rows:[],errors:0};
 const save=()=>fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2)+'\n');
 for(const c of s.cases){
  const source=c.lines.join('\n');let offset=0;
  const spans=c.lines.map((text,i)=>{const span=[offset,offset+text.length];offset+=text.length+1;return {id:c.id+'-'+(i+1),text,span};});
  let records=[],error=null,elapsedMs=null,modelCalls=null;
  try{
   const out=await adapter.extract(source);elapsedMs=out.elapsedMs;modelCalls=out.modelCalls;
   const brief=analyze(source,out.records);records=brief.records.filter(r=>Array.isArray(r.span));
   for(const r of records)if(source.slice(...r.span)!==r.evidence)throw Error('Evidence mismatch');
   if(assess(brief,{projectId:'scope-hold-development',history:[],limit:64}).approvalAutomation!=='locked')throw Error('Approval lock changed');
  }catch(e){error=e.message;report.errors++;}
  const rows=spans.map(x=>{const hits=records.filter(r=>r.span[0]<x.span[1]&&x.span[0]<r.span[1]);return {...x,expected:g.decisions[x.id],actual:error?'error':hits.some(r=>r.status==='confirmed')?'confirmed':hits.some(r=>r.status==='unclear')?'unclear':'context'};});
  report.rows.push(...rows);report.cases.push({id:c.id,elapsedMs,modelCalls,error,records});save();
  console.log(JSON.stringify({id:c.id,rows:rows.map(r=>[r.id,r.expected,r.actual]),elapsedMs,modelCalls,error}));
 }
 if(JSON.stringify(hashes())!==JSON.stringify(report.runtimeHashes))throw Error('Runtime changed during evaluation');
 const rows=report.rows;
 const metric=k=>{const tp=rows.filter(x=>x.expected===k&&x.actual===k).length,fp=rows.filter(x=>x.expected!==k&&x.actual===k).length,fn=rows.filter(x=>x.expected===k&&x.actual!==k).length;return {tp,fp,fn,precision:tp+fp?tp/(tp+fp):null,recall:tp+fn?tp/(tp+fn):null};};
 report.summary={total:rows.length,correct:rows.filter(x=>x.expected===x.actual).length,metrics:Object.fromEntries(states.map(k=>[k,metric(k)])),provisionalFalseConfirmations:rows.filter(x=>x.expected!=='confirmed'&&x.actual==='confirmed').map(x=>x.id),errors:report.errors};
 save();console.log('SUMMARY '+JSON.stringify(report.summary));if(report.errors)process.exitCode=1;
})().catch(e=>{console.error(e.message);process.exitCode=2});
