'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {createClauseAdapter}=require('../../modules/qwen-clause.cjs'),{analyze}=require('../../engine.js'),{assess}=require('../../modules/scopeguard.cjs');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const [dir,mode]=process.argv.slice(2);if(mode&&mode!=='--atomic')throw Error('Unknown evaluation mode');if(!dir)throw Error('New output directory required');
const input=fs.readFileSync(path.join(__dirname,'fixtures/owner-public-derived.json'));
const approval=fs.readFileSync(path.join(__dirname,'fixtures/owner-approved-decisions.json'));
if(sha(approval)!=='6938e1e0bdcca25408027f6a25845164c72d1ebaba5cdeb22bbe2fc43eaf1b0d')throw Error('Owner decision hash mismatch');
const labels=JSON.parse(approval),packet=JSON.parse(input);
if(sha(input)!==labels.sourceSha256||labels.mode!=='owner-reviewed-development'||labels.ownerApprovedSplits!==false)throw Error('Wrong source or decision mode');
const expectedIds=['D2','D3','F1','F2','F3','F4','F5','G1','G2','G3','G4','T1','T2','T3','T4','T5','T6'];
if(Object.keys(labels.decisions).length!==expectedIds.length||expectedIds.some(id=>!['confirmed','unclear','context','split'].includes(labels.decisions[id])))throw Error('Incomplete decision set');
const atomicBytes=mode==='--atomic'?fs.readFileSync(path.join(__dirname,'fixtures/owner-approved-atomic.json')):null;
const atomic=atomicBytes?JSON.parse(atomicBytes):null;
if(atomic&&(sha(atomicBytes)!=='4b2640845ff064486428e147f62b85654861db18e3d7f1c70c7594d4c64228b3'||atomic.sourceSha256!==sha(input)||atomic.priorApprovalSha256!==sha(approval)||atomic.mode!==labels.mode||atomic.independentHumanAcceptance!==false||Object.keys(atomic.decisions).length!==labels.pending.length||labels.pending.some(p=>!['confirmed','unclear','context'].includes(atomic.decisions[p.id]))))throw Error('Atomic owner decision mismatch');
const keys=['D','F','G','T'];
const adapter=createClauseAdapter({model:'qwen3.5:0.8b'});
const scores=(rows)=>{
 const scored=rows.filter(r=>r.expected&&r.expected!=='split'),counts={};
 for(const label of ['confirmed','unclear','context']){
  let tp=0,fp=0,fn=0;
  for(const r of scored){if(r.expected===label&&r.actual===label)tp++;else if(r.expected!==label&&r.actual===label)fp++;else if(r.expected===label&&r.actual!==label)fn++;}
  counts[label]={tp,fp,fn,precision:tp+fp?tp/(tp+fp):null,recall:tp+fn?tp/(tp+fn):null};
 }
 return {total:scored.length,correct:scored.filter(r=>r.expected===r.actual).length,forbiddenConfirmations:scored.filter(r=>r.expected!=='confirmed'&&r.actual==='confirmed').length,counts};
};
(async()=>{
 fs.mkdirSync(dir,{recursive:false});const tags=await(await fetch('http://127.0.0.1:11434/api/tags',{signal:AbortSignal.timeout(5000)})).json();
 const modelDigest=tags.models.find(m=>m.name===adapter.model)?.digest;if(!modelDigest)throw Error('Model absent');
 const report={sourceHash:sha(input),approvalHash:sha(approval),model:adapter.model,modelDigest,mode:labels.mode,independentHumanAcceptance:false,ownerApprovedSplits:!!atomic,atomicApprovalHash:atomicBytes?sha(atomicBytes):null,rows:[],cases:[],errors:0};
 for(const [i,c] of packet.cases.entries()){
  const source=c.lines.join('\n');let start=0;const spans=c.lines.map((line,j)=>{const span=[start,start+line.length];start+=line.length+1;return {id:keys[i]+(j+1),text:line,span};});
  let records=[],elapsedMs=null,error=null,modelCalls=null;
  try{const a=await adapter.extract(source);elapsedMs=a.elapsedMs;modelCalls=a.modelCalls;const out=analyze(source,a.records);records=out.records.filter(r=>r.span);if(records.some(r=>source.slice(...r.span)!==r.evidence))throw Error('Invalid evidence');if(assess(out,{projectId:'owner-reviewed-development',history:[],limit:64}).approvalAutomation!=='locked')throw Error('Approval gate changed');}catch(e){error=e.message;report.errors++;}
  function classify(span){if(error)return 'error';const found=records.filter(r=>r.span[0]<span[1]&&span[0]<r.span[1]);return found.some(r=>r.status==='confirmed')?'confirmed':found.some(r=>r.status==='unclear')?'unclear':'context';}
  for(const s of spans){
   const actual=classify(s.span);report.rows.push({...s,expected:labels.decisions[s.id]||null,actual});
   for(const p of labels.pending.filter(p=>p.id.startsWith(s.id)&&p.id.length===s.id.length+1)){
    const at=s.text.indexOf(p.source);if(at<0)throw Error('Split evidence mismatch');
    const span=[s.span[0]+at,s.span[0]+at+p.source.length];const overlapping=records.filter(r=>r.span[0]<span[1]&&span[0]<r.span[1]);
    const exact=overlapping.length===1&&overlapping[0].span[0]===span[0]&&overlapping[0].span[1]===span[1]&&overlapping[0].evidence===p.source;
    const actual=classify(span),expected=atomic?atomic.decisions[p.id]:null;
    report.rows.push({id:p.id,text:p.source,span,expected,proposed:p.proposed,actual,pending:!atomic,atomic:true,exact,strictMatch:!!atomic&&exact&&actual===expected});
   }
  }
  report.cases.push({id:c.id,elapsedMs,modelCalls,error,records});fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2));
 }
 report.metrics=scores(report.rows);if(atomic){const parts=report.rows.filter(r=>r.atomic);report.atomicMetrics={total:parts.length,exactSpans:parts.filter(r=>r.exact).length,strictMatches:parts.filter(r=>r.strictMatch).length};}fs.writeFileSync(path.join(dir,'report.json'),JSON.stringify(report,null,2));
 console.log(JSON.stringify({metrics:report.metrics,atomicMetrics:report.atomicMetrics,errors:report.errors,rows:report.rows.map(r=>[r.id,r.expected,r.actual,r.pending?r.proposed:null]),cases:report.cases.map(c=>[c.id,c.elapsedMs,c.modelCalls,c.error])}));
 if(report.errors||(atomic&&(report.metrics.correct!==report.metrics.total||report.atomicMetrics.strictMatches!==report.atomicMetrics.total)))process.exitCode=1;
})().catch(e=>{console.error(e.message);process.exitCode=2;});
