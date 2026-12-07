'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const [resultPath,outPath]=process.argv.slice(2);
if(!resultPath||!outPath)throw Error('usage: score-owner-fresh-ten.cjs RESULT_JSON NEW_COMPARISON_JSON');
const fixture=name=>fs.readFileSync(path.join(__dirname,'fixtures',name));
const source=fixture('owner-fresh-ten-source.json'),proposed=fixture('owner-fresh-ten-proposed.json');
if(sha(source)!=='40b30f5a92970e90fe2c0afc42dafedbb044a2580377e0599105c70368d1728c'||sha(proposed)!=='f36379a0ce50d32414a9bd10188124020baea64331df4292aead0da2e09442ac')throw Error('Frozen input or proposed labels changed');
const s=JSON.parse(source),g=JSON.parse(proposed).decisions,bytes=fs.readFileSync(resultPath),r=JSON.parse(bytes);
if(r.sourceHash!==sha(source)||r.ownerApproved!==false||r.independentHumanAcceptance!==false||r.status!=='measured-owner-pending')throw Error('Incompatible review result');
if(!Array.isArray(r.candidate)||r.candidate.length!==s.cases.length||new Set(r.candidate.map(c=>c.id)).size!==s.cases.length)throw Error('Incomplete candidate results');
const labels=['confirmed','unclear','context'];
const A=r.reviews['gemma3:1b']?.labels||{},B=r.reviews['llama3.2:1b']?.labels||{},C=r.adjudication?.labels||{};
const rows=[];
for(const c of s.cases){
 const run=r.candidate.find(x=>x.id===c.id);
 if(!run)throw Error('Missing candidate');
 const text=c.lines.join('\n');
 for(const record of run.records||[])if(!Array.isArray(record.span)||text.slice(...record.span)!==record.evidence)throw Error('Invalid evidence span');
 for(const [i,t] of c.lines.entries()){
  const id=c.id+'-'+(i+1),actual=run.error?'error':run.projected?.[id];
  if(!labels.includes(g[id])||(!labels.includes(actual)&&actual!=='error'))throw Error('Invalid or missing label');
  rows.push({id,text:t,expected:g[id],actual,A:A[id]||null,B:B[id]||null,adjudicated:C[id]||(A[id]===B[id]?A[id]:null)||null});
 }
}
if(Object.keys(g).length!==rows.length)throw Error('Unexpected proposed labels');
const metric=k=>{const tp=rows.filter(x=>x.expected===k&&x.actual===k).length,fp=rows.filter(x=>x.expected!==k&&x.actual===k).length,fn=rows.filter(x=>x.expected===k&&x.actual!==k).length;return {tp,fp,fn,precision:tp+fp?tp/(tp+fp):null,recall:tp+fn?tp/(tp+fn):null}};
const report={sourceHash:sha(source),proposedHash:sha(proposed),resultHash:sha(bytes),ownerApproved:false,independentHumanAcceptance:false,correct:rows.filter(x=>x.expected===x.actual).length,total:rows.length,metrics:Object.fromEntries(labels.map(k=>[k,metric(k)])),falseConfirmations:rows.filter(x=>x.expected!=='confirmed'&&x.actual==='confirmed').map(x=>x.id),cases:s.cases.map(c=>({id:c.id,correct:rows.filter(x=>x.id.startsWith(c.id+'-')&&x.expected===x.actual).length,total:c.lines.length,elapsedMs:r.candidate.find(x=>x.id===c.id).elapsedMs})),rows};
fs.writeFileSync(outPath,JSON.stringify(report,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify({correct:report.correct,total:report.total,metrics:report.metrics,falseConfirmations:report.falseConfirmations}));
