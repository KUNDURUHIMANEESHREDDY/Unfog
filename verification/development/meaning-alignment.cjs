'use strict';
// Development-only scoring of explicitly reviewed equivalence groups.
// This module validates evidence and accounting, not the truth of LLM judgments.
const fs=require('node:fs'),crypto=require('node:crypto');
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
function validate(source,r,classified){
 if(!r||!Array.isArray(r.span)||r.span.length!==2||!r.span.every(Number.isInteger))throw Error('Invalid evidence span');
 const [a,b]=r.span;
 const split=i=>i>0&&i<source.length&&/[\uD800-\uDBFF]/.test(source[i-1])&&/[\uDC00-\uDFFF]/.test(source[i]);
 if(a<0||b<=a||b>source.length||split(a)||split(b)||typeof r.evidence!=='string'||!r.evidence.trim()||source.slice(a,b)!==r.evidence)throw Error('Invalid evidence');
 if(classified&&(r.status!=='confirmed'||typeof r.field!=='string'||!r.field.trim()))throw Error('Confirmed classified records required');
}
const metrics=(referenceMatched,predictionMatched,referenceTotal,predictionTotal)=>({referenceMatched,predictionMatched,referenceTotal,predictionTotal,precision:predictionTotal?predictionMatched/predictionTotal:null,recall:referenceTotal?referenceMatched/referenceTotal:null});
function scoreCase(source,references,predictions,groups,excluded=[]){
 if(typeof source!=='string'||![references,predictions,groups,excluded].every(Array.isArray))throw Error('Invalid case');
 for(const r of [...references,...predictions])validate(source,r,true);
 for(const r of excluded)validate(source,r,false);
 const refUsed=new Set(),predUsed=new Set();
 function consume(indices,records,used){
  if(!Array.isArray(indices)||!indices.length)throw Error('Missing index group');
  for(const i of indices){
   if(!Number.isInteger(i)||i<0||i>=records.length)throw Error('Invalid index');
   if(used.has(i))throw Error('Duplicate alignment index');
   used.add(i);
  }
  return indices.map(i=>records[i]);
 }
 let fr=0,fp=0;
 for(const group of groups){
  if(typeof group.reason!=='string'||!group.reason.trim())throw Error('Missing equivalence reason');
  const r=consume(group.references,references,refUsed),p=consume(group.predictions,predictions,predUsed);
  // A mixed-field merged record is not given credit as a correct field group.
  const fields=new Set([...r,...p].map(x=>x.field));
  if(fields.size===1){fr+=r.length;fp+=p.length;}
 }
 const counts=new Map(),key=r=>JSON.stringify([r.field,r.status,r.span]);
 for(const r of references)counts.set(key(r),(counts.get(key(r))||0)+1);
 let exact=0;
 for(const p of predictions){const k=key(p),n=counts.get(k)||0;if(n){exact++;counts.set(k,n-1);}}
 let forbiddenOverlapPairs=0;
 for(const p of predictions)for(const x of excluded)if(p.span[0]<x.span[1]&&x.span[0]<p.span[1])forbiddenOverlapPairs++;
 return {meaning:metrics(refUsed.size,predUsed.size,references.length,predictions.length),fieldAware:metrics(fr,fp,references.length,predictions.length),exact:metrics(exact,exact,references.length,predictions.length),forbiddenOverlapPairs,unmatchedReferences:references.map((_,i)=>i).filter(i=>!refUsed.has(i)),unmatchedPredictions:predictions.map((_,i)=>i).filter(i=>!predUsed.has(i))};
}
function scorePacket(packetBytes,resultBytes,review){
 if(review.packetSha256!==sha(packetBytes)||review.resultsSha256!==sha(resultBytes)||review.reviewMode!=='llm-equivalence-development'||review.acceptanceAdmitted!==false)throw Error('Review provenance mismatch');
 const packet=JSON.parse(packetBytes),results=JSON.parse(resultBytes);
 if(results.packetSha256!==sha(packetBytes))throw Error('Prediction packet mismatch');
 const unique=(rows,key)=>{if(!Array.isArray(rows)||new Set(rows.map(x=>x[key])).size!==rows.length)throw Error('Duplicate or invalid cases');return new Map(rows.map(x=>[x[key],x]));};
 const source=unique(packet.cases,'id'),output=unique(results.rows,'id'),judgments=unique(review.cases,'id');
 if(source.size!==output.size||source.size!==judgments.size)throw Error('Incomplete case coverage');
 const rows=[];
 for(const [id,c] of source){
  const o=output.get(id),j=judgments.get(id);if(!o||!j||typeof j.notes!=='string'||!j.notes.trim())throw Error('Incomplete case judgment');
  if(sha(c.source)!==c.sourceSha256)throw Error('Source hash mismatch');
  if(o.functional===true&&o.result?.source!==c.source)throw Error('Source mismatch');
  const pred=o.functional===true?o.result.confirmed:[];
  if(!Array.isArray(pred))throw Error('Missing predictions');
  const s=scoreCase(c.source,c.reference,pred,j.groups,c.excluded);
  rows.push({id,functional:o.functional===true,...s,notes:j.notes});
 }
 const summary={};
 for(const k of ['meaning','fieldAware','exact']){
  const totals=rows.reduce((a,r)=>{for(const n of Object.keys(a))a[n]+=r[k][n];return a;},{referenceMatched:0,predictionMatched:0,referenceTotal:0,predictionTotal:0});
  summary[k]=metrics(totals.referenceMatched,totals.predictionMatched,totals.referenceTotal,totals.predictionTotal);
 }
 return {scope:'LLM-reviewed confirmed-record meaning agreement on development data; not independent acceptance',packetSha256:review.packetSha256,resultsSha256:review.resultsSha256,acceptanceAdmitted:false,cases:rows.length,functionalCases:rows.filter(r=>r.functional).length,fullyMatchedCases:rows.filter(r=>r.functional&&!r.unmatchedPredictions.length&&!r.unmatchedReferences.length&&!r.forbiddenOverlapPairs&&r.fieldAware.referenceMatched===r.fieldAware.referenceTotal).length,forbiddenOverlapPairs:rows.reduce((n,r)=>n+r.forbiddenOverlapPairs,0),summary,rows};
}
if(require.main===module){
 const [p,r,j,o]=process.argv.slice(2);if(!p||!r||!j||!o)throw Error('Usage: node meaning-alignment.cjs packet.json results.json review.json report.json');
 const report=scorePacket(fs.readFileSync(p),fs.readFileSync(r),JSON.parse(fs.readFileSync(j,'utf8')));
 fs.writeFileSync(o,JSON.stringify(report,null,2)+'\n',{flag:'wx'});
 console.log(JSON.stringify({...report,rows:undefined}));
}
module.exports={scoreCase,scorePacket};
