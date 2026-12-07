'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),os=require('node:os');
const {createClauseAdapter,clauses}=require('../../modules/qwen-clause.cjs'),{analyze}=require('../../engine.js'),{assess}=require('../../modules/scopeguard.cjs'),{createSplitFetch,backgroundSpans,primary,reviewer}=require('./split-semantic.cjs');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const read=(n,h)=>{const b=fs.readFileSync(path.join(__dirname,'fixtures',n));if(sha(b)!==h)throw Error('Frozen hash mismatch: '+n);return JSON.parse(b);};
const dir=process.argv[2];if(!dir)throw Error('NEW_OUTPUT_DIR required');
const ten=read('owner-fresh-ten-source.json','40b30f5a92970e90fe2c0afc42dafedbb044a2580377e0599105c70368d1728c'),tg=read('owner-fresh-ten-proposed.json','f36379a0ce50d32414a9bd10188124020baea64331df4292aead0da2e09442ac'),ta=read('owner-fresh-ten-approval.json','77a0b69184e27e9a8043988c88d518b3007b770d2c92a43f68062e5a606a5ab2');
if(!ta.ownerApproved||ta.independentHumanAcceptance!==false||ta.sourceSha256!=='40b30f5a92970e90fe2c0afc42dafedbb044a2580377e0599105c70368d1728c'||ta.referenceSha256!=='f36379a0ce50d32414a9bd10188124020baea64331df4292aead0da2e09442ac'||ta.approvedDecisionCount!==29)throw Error('Owner approval mismatch');
const first=read('owner-public-derived.json','a14fbc2448f291df16da817668f22a92e1dafae7c8fb74d5177c286c78021f0f'),fg=read('owner-approved-decisions.json','6938e1e0bdcca25408027f6a25845164c72d1ebaba5cdeb22bbe2fc43eaf1b0d'),fa=read('owner-approved-atomic.json','4b2640845ff064486428e147f62b85654861db18e3d7f1c70c7594d4c64228b3');
if(fg.mode!=='owner-reviewed-development'||fa.independentHumanAcceptance!==false||fa.sourceSha256!==fg.sourceSha256||fa.priorApprovalSha256!=='6938e1e0bdcca25408027f6a25845164c72d1ebaba5cdeb22bbe2fc43eaf1b0d')throw Error('Atomic approval mismatch');
const configs=[
 {id:'design',source:read('design-gate-fresh-source.json','1d9a59aa8f94ef26b511beb8ee57235191a24b9a2359c8a194c518ea7364aea1'),gold:read('design-gate-fresh-proposed.json','06543119601faa354d9040b78f51d69b8376b6140205327bebfe1040f1ba4abd').decisions,approved:false},
 {id:'challenge',source:read('semantic-verifier-challenge.json','627f8191d29b6ba41b795e69525388c16a8ec4f1e1f2c83915a100f807feb49b'),gold:read('semantic-verifier-challenge-proposed.json','e5596491183cc5133c5cf0b778df1b580680acd1d7abb479301a2a2301803d48').decisions,approved:false},
 {id:'owner-ten',source:ten,gold:tg.decisions,approved:true},
 {id:'owner-atomic',source:first,gold:fg.decisions,approved:true,atoms:fg.pending,atomGold:fa.decisions}
];
const metric=(rows,k)=>{const tp=rows.filter(r=>r.expected===k&&r.actual===k).length,fp=rows.filter(r=>r.expected!==k&&r.actual===k).length,fn=rows.filter(r=>r.expected===k&&r.actual!==k).length;return {tp,fp,fn,precision:tp+fp?tp/(tp+fp):null,recall:tp+fn?tp/(tp+fn):null};};
(async()=>{
 const tags=await(await fetch('http://127.0.0.1:11434/api/tags',{signal:AbortSignal.timeout(5000)})).json();
 const digests=Object.fromEntries([primary,reviewer].map(name=>[name,tags.models.find(m=>m.name===name)?.digest]));if(Object.values(digests).some(x=>!x))throw Error('Model missing');
 fs.mkdirSync(dir,{recursive:false});
 const report={models:digests,runtimePromotion:false,independentHumanAcceptance:false,packets:[]};
 const save=()=>fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2)+'\n');
 for(const p of configs){
  const out={id:p.id,ownerApproved:p.approved,rows:[],cases:[]};report.packets.push(out);
  for(const [i,c] of p.source.cases.entries()){
   const source=c.lines.join('\n'),trace=[],freeMiB=Math.round(os.freemem()/1048576);
   let offset=0;const spans=c.lines.map((text,j)=>{const span=[offset,offset+text.length];offset+=text.length+1;return {id:p.atoms?'DFGT'[i]+(j+1):c.id+'-'+(j+1),span,text};});
   let records=[],background=[],error=null,elapsedMs=null,modelCalls=null;
   try{
    const a=await createClauseAdapter({model:primary,timeoutMs:120000,fetchImpl:createSplitFetch({trace,admit:model=>{const free=Math.round(os.freemem()/1048576);if(free<2000)throw Error('Memory admission blocked '+model+' '+free+' MiB');}})}).extract(source);
    elapsedMs=a.elapsedMs;modelCalls=a.modelCalls;background=backgroundSpans(source,clauses(source),a.records,trace);
    const brief=analyze(source,a.records,background);records=brief.records.filter(r=>Array.isArray(r.span));
    for(const r of [...a.records,...records,...background])if(source.slice(...r.span)!==r.evidence)throw Error('Evidence mismatch');
    if(assess(brief,{projectId:'split-semantic-research',history:[],limit:64}).approvalAutomation!=='locked')throw Error('Approval lock changed');
   }catch(e){error=e.message;}
   const classify=span=>{if(error)return 'error';const hits=records.filter(r=>r.span[0]<span[1]&&span[0]<r.span[1]);return hits.some(r=>r.status==='confirmed')?'confirmed':hits.some(r=>r.status==='unclear')?'unclear':'context';};
   const rows=[];
   for(const s of spans){
    if(p.gold[s.id]&&p.gold[s.id]!=='split')rows.push({...s,expected:p.gold[s.id],actual:classify(s.span)});
    for(const atom of (p.atoms||[]).filter(x=>x.id.startsWith(s.id)&&x.id.length===s.id.length+1)){
     const at=s.text.indexOf(atom.source);if(at<0)throw Error('Atomic source missing');
     const span=[s.span[0]+at,s.span[0]+at+atom.source.length],hits=records.filter(r=>r.span[0]<span[1]&&span[0]<r.span[1]);
     rows.push({id:atom.id,text:atom.source,span,expected:p.atomGold[atom.id],actual:classify(span),atomic:true,exact:hits.length===1&&hits[0].span[0]===span[0]&&hits[0].span[1]===span[1]&&hits[0].evidence===atom.source});
    }
   }
   out.rows.push(...rows);out.cases.push({id:c.id,freeMiB,error,elapsedMs,modelCalls,records,background,trace});save();
   console.log(JSON.stringify({packet:p.id,id:c.id,correct:rows.filter(r=>r.actual===r.expected).length,total:rows.length,elapsedMs,background:background.length,stages:trace.flatMap(t=>t.stages).length,rejected:trace.filter(t=>t.rejected).length,error}));
  }
  out.summary={correct:out.rows.filter(r=>r.actual===r.expected).length,total:out.rows.length,metrics:Object.fromEntries(['confirmed','unclear','context'].map(k=>[k,metric(out.rows,k)])),falseConfirmations:out.rows.filter(r=>r.expected!=='confirmed'&&r.actual==='confirmed').map(r=>r.id),rejectedBatches:out.cases.flatMap(c=>c.trace).filter(t=>t.rejected).length,errors:out.cases.filter(c=>c.error).length,backgroundSpans:out.cases.flatMap(c=>c.background).length,atomicStrict:out.rows.filter(r=>r.atomic&&r.exact&&r.actual===r.expected).length};
  save();console.log('SUMMARY '+JSON.stringify({id:p.id,...out.summary}));
 }
})().catch(e=>{console.error(e.message);process.exitCode=1});
