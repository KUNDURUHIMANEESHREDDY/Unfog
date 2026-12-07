'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),os=require('node:os');
const {createClauseAdapter}=require('../../modules/qwen-clause.cjs'),{analyze}=require('../../engine.js'),{assess}=require('../../modules/scopeguard.cjs'),{createResearchFetch}=require('./evidence-verifier.cjs');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const dir=process.argv[2];if(!dir)throw Error('NEW_OUTPUT_DIR required');
const config=[
 ['design','design-gate-fresh-source.json','1d9a59aa8f94ef26b511beb8ee57235191a24b9a2359c8a194c518ea7364aea1','design-gate-fresh-proposed.json','06543119601faa354d9040b78f51d69b8376b6140205327bebfe1040f1ba4abd'],
 ['challenge','semantic-verifier-challenge.json','627f8191d29b6ba41b795e69525388c16a8ec4f1e1f2c83915a100f807feb49b','semantic-verifier-challenge-proposed.json','e5596491183cc5133c5cf0b778df1b580680acd1d7abb479301a2a2301803d48']
];
const read=(name,hash)=>{const bytes=fs.readFileSync(path.join(__dirname,'fixtures',name));if(sha(bytes)!==hash)throw Error('Frozen fixture mismatch');return JSON.parse(bytes);};
const packets=config.map(([id,s,sh,g,gh])=>({id,source:read(s,sh),gold:read(g,gh),sourceHash:sh,goldHash:gh}));
for(const p of packets){const ids=p.source.cases.flatMap(c=>c.lines.map((_,i)=>c.id+'-'+(i+1)));if(p.gold.ownerApproved!==false||Object.keys(p.gold.decisions).length!==ids.length||ids.some(id=>!['confirmed','unclear','context'].includes(p.gold.decisions[id])))throw Error('Bad reference');}
const choices=[['baseline','qwen3.5:0.8b','field'],['strong-field','qwen2.5:3b-instruct','field'],['strong-evidence','qwen2.5:3b-instruct','evidence'],['small-evidence','qwen3.5:0.8b','evidence']];
const selection=process.argv.slice(3);
if(new Set(selection).size!==selection.length||selection.some(n=>!choices.some(v=>v[0]===n)))throw Error('Invalid variant selection');
const variants=selection.length?selection.map(n=>choices.find(v=>v[0]===n)):choices;
const metric=(rows,k)=>{const tp=rows.filter(r=>r.expected===k&&r.actual===k).length,fp=rows.filter(r=>r.expected!==k&&r.actual===k).length,fn=rows.filter(r=>r.expected===k&&r.actual!==k).length;return {tp,fp,fn,precision:tp+fp?tp/(tp+fp):null,recall:tp+fn?tp/(tp+fn):null};};
(async()=>{
 const tags=await(await fetch('http://127.0.0.1:11434/api/tags',{signal:AbortSignal.timeout(5000)})).json();
 fs.mkdirSync(dir,{recursive:false});
 const report={ownerApproved:false,independentHumanAcceptance:false,runtimePromotion:false,packets:packets.map(({id,sourceHash,goldHash})=>({id,sourceHash,goldHash})),variants:[]};
 const save=()=>fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2)+'\n');
 for(const [name,model,mode] of variants){
  const digest=tags.models.find(x=>x.name===model)?.digest;if(!digest)throw Error('Model missing '+model);
  const v={name,model,digest,mode,packets:[]};report.variants.push(v);
  for(const p of packets){
   const result={id:p.id,rows:[],cases:[]};v.packets.push(result);
   for(const c of p.source.cases){
    const source=c.lines.join('\n'),trace=[],min=model==='qwen3.5:0.8b'?1800:3000,freeMiB=Math.round(os.freemem()/1048576);
    let offset=0;const spans=c.lines.map((text,i)=>{const span=[offset,offset+text.length];offset+=text.length+1;return {id:c.id+'-'+(i+1),span,text};});
    let records=[],rawLabels={},adapterRecords=[],error=null,elapsedMs=null;
    try{
     if(freeMiB<min)throw Error('Memory admission blocked: '+freeMiB+' MiB');
     const a=createClauseAdapter({model:'qwen3.5:0.8b',timeoutMs:60000,fetchImpl:createResearchFetch({model,mode,trace})});
     const out=await a.extract(source);elapsedMs=out.elapsedMs;rawLabels=out.rawLabels;adapterRecords=out.records;
     const brief=analyze(source,out.records);records=brief.records.filter(r=>Array.isArray(r.span));
     for(const r of [...adapterRecords,...records])if(source.slice(...r.span)!==r.evidence)throw Error('Evidence mismatch');
     if(assess(brief,{projectId:'semantic-research',history:[],limit:64}).approvalAutomation!=='locked')throw Error('Approval lock changed');
    }catch(e){error=e.message;}
    const rows=spans.map(x=>{const hits=records.filter(r=>r.span[0]<x.span[1]&&x.span[0]<r.span[1]);return {...x,expected:p.gold.decisions[x.id],actual:error?'error':hits.some(r=>r.status==='confirmed')?'confirmed':hits.some(r=>r.status==='unclear')?'unclear':'context'};});
    result.rows.push(...rows);result.cases.push({id:c.id,freeMiB,elapsedMs,error,rawLabels,adapterRecords,records,trace});save();
    console.log(JSON.stringify({name,packet:p.id,id:c.id,correct:rows.filter(r=>r.actual===r.expected).length,total:rows.length,elapsedMs,rejected:trace.filter(t=>t.rejected).length,error}));
   }
   result.summary={correct:result.rows.filter(r=>r.actual===r.expected).length,total:result.rows.length,metrics:Object.fromEntries(['confirmed','unclear','context'].map(k=>[k,metric(result.rows,k)])),falseConfirmations:result.rows.filter(r=>r.expected!=='confirmed'&&r.actual==='confirmed').map(r=>r.id),errors:result.cases.filter(c=>c.error).length,rejectedBatches:result.cases.flatMap(c=>c.trace).filter(t=>t.rejected).length,elapsedMs:result.cases.map(c=>c.elapsedMs)};
   save();console.log('SUMMARY '+JSON.stringify({name,packet:p.id,...result.summary}));
  }
 }
})().catch(e=>{console.error(e.message);process.exitCode=1});
