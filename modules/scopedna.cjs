'use strict';
// Explicit review snapshots; proposed changes only. No persistence, model calls or scope writes.
const {createHash}=require('node:crypto');
const {validateInput,isStructuralHeading}=require('./briefcompiler');
const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('hex');
const freeze=o=>{if(o&&typeof o==='object'){for(const v of Object.values(o))freeze(v);Object.freeze(o);}return o;};
const key=r=>JSON.stringify([r.field,r.evidence]);
const scalar=new Set(['Budget','Deadline']);
const copy=r=>({recordId:r.id,field:r.field,evidence:r.evidence,span:[...r.span]});
function validateBrief(b){
 if(!b||!['rules','qwen','review-only'].includes(b.extractionMode)||!Array.isArray(b.records)||b.records.length>20000)throw Error('Invalid compiler result');
 validateInput(b.source);
 const ids=new Set();
 for(const r of b.records){
  if(!r||typeof r.id!=='string'||!r.id||ids.has(r.id)||typeof r.field!=='string'||!r.field||!['confirmed','unclear','missing'].includes(r.status))throw Error('Invalid compiler record');
  ids.add(r.id);
  if(r.status==='missing'){if(r.evidence!==null||r.span!==null)throw Error('Invalid missing evidence');continue;}
  if(typeof r.evidence!=='string'||!r.evidence.trim()||!Array.isArray(r.span)||r.span.length!==2||!r.span.every(Number.isInteger)||r.span[0]<0||r.span[1]>b.source.length||r.span[1]<=r.span[0]||b.source.slice(...r.span)!==r.evidence)throw Error('Invalid evidence span');
 }
}
function validReview(projectId,reviewedBy,reviewedAt){
 if(typeof projectId!=='string'||!projectId.trim()||projectId.length>200||typeof reviewedBy!=='string'||!reviewedBy.trim()||reviewedBy.length>200||typeof reviewedAt!=='string'||!Number.isFinite(Date.parse(reviewedAt))||! /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(reviewedAt))throw Error('Explicit review metadata required');
}
function payload(b){return {version:b.version,projectId:b.projectId,revision:b.revision,previousFingerprint:b.previousFingerprint,reviewedBy:b.reviewedBy,reviewedAt:b.reviewedAt,source:b.source,nextId:b.nextId,requirements:b.requirements};}
function validateBaseline(b){
 if(!b||b.version!==1||!Number.isSafeInteger(b.revision)||b.revision<1||!Number.isSafeInteger(b.nextId)||b.nextId<1||!Array.isArray(b.requirements)||!b.requirements.length||b.requirements.length>20000)throw Error('Invalid baseline');
 validReview(b.projectId,b.reviewedBy,b.reviewedAt);validateInput(b.source);
 if(b.fingerprint!==hash(payload(b)))throw Error('Baseline fingerprint mismatch');
 if(b.revision===1?b.previousFingerprint!==null:! /^[a-f0-9]{64}$/.test(b.previousFingerprint))throw Error('Invalid baseline lineage');
 const ids=new Set(),records=new Set(),keys=new Set();
 for(const r of b.requirements){
  if(!r||typeof r.id!=='string'||! /^D[1-9]\d*$/.test(r.id)||Number(r.id.slice(1))>=b.nextId||ids.has(r.id)||typeof r.recordId!=='string'||records.has(r.recordId)||typeof r.field!=='string'||!r.field||typeof r.evidence!=='string'||!r.evidence.trim()||!Array.isArray(r.span)||r.span.length!==2||!r.span.every(Number.isInteger)||r.span[0]<0||r.span[1]>b.source.length||r.span[1]<=r.span[0]||b.source.slice(...r.span)!==r.evidence||keys.has(key(r)))throw Error('Invalid baseline evidence or identity');
  ids.add(r.id);records.add(r.recordId);keys.add(key(r));
 }
}
function candidates(b){return b.records.filter(r=>r.status==='confirmed'&&!isStructuralHeading(r.evidence));}
function match(base,brief,explicit){
 if(!Array.isArray(explicit))throw Error('Invalid matches');
 const old=base.requirements,now=candidates(brief),pairs=[],usedOld=new Set(),usedNew=new Set();
 const link=(a,b,method)=>{if(usedOld.has(a.id)||usedNew.has(b.id))throw Error('Duplicate match');usedOld.add(a.id);usedNew.add(b.id);pairs.push({a,b,method});};
 // Exact identities take precedence over user-supplied mappings.
 for(const a of old){const hits=now.filter(b=>key(a)===key(b));if(hits.length===1)link(a,hits[0],'exact');}
 for(const e of explicit){
  if(!e||typeof e!=='object')throw Error('Invalid match');
  const a=old.find(x=>x.id===e.requirementId),b=now.find(x=>x.id===e.recordId);
  if(!a||!b)throw Error('Unknown match endpoint');
  if(a.field!==b.field)throw Error('Match field mismatch');
  link(a,b,'explicit');
 }
 for(const field of scalar){
  const aa=old.filter(r=>r.field===field),bb=now.filter(r=>r.field===field);
  if(aa.length===1&&bb.length===1&&!usedOld.has(aa[0].id)&&!usedNew.has(bb[0].id)&&!brief.records.some(r=>r.status==='unclear'&&r.field===field))link(aa[0],bb[0],'unique-scalar');
 }
 return {pairs,old:old.filter(r=>!usedOld.has(r.id)),now:now.filter(r=>!usedNew.has(r.id))};
}
function createBaseline(brief,options={}){
 const {projectId,reviewedRecordIds,reviewedBy,reviewedAt,previous=null,matches=[]}=options;
 validReview(projectId,reviewedBy,reviewedAt);validateBrief(brief);
 if(brief.extractionMode==='review-only')throw Error('Review-only analysis cannot establish baseline');
 if(!Array.isArray(reviewedRecordIds)||!reviewedRecordIds.length||new Set(reviewedRecordIds).size!==reviewedRecordIds.length)throw Error('Explicit reviewed record selection required');
 const now=candidates(brief),selected=reviewedRecordIds.map(id=>now.find(r=>r.id===id));
 if(selected.some(r=>!r))throw Error('Only confirmed candidates can be reviewed into baseline');
 if(new Set(selected.map(key)).size!==selected.length)throw Error('Duplicate reviewed evidence');
 let nextId=1,revision=1,previousFingerprint=null,carried=new Map();
 if(previous){
  validateBaseline(previous);if(previous.projectId!==projectId)throw Error('Baseline project mismatch');
  if(Date.parse(reviewedAt)<Date.parse(previous.reviewedAt))throw Error('Review time precedes baseline');
  const m=match(previous,brief,matches);carried=new Map(m.pairs.map(x=>[x.b.id,x.a.id]));nextId=previous.nextId;revision=previous.revision+1;previousFingerprint=previous.fingerprint;
 }else if(matches.length)throw Error('Matches require previous baseline');
 const requirements=selected.map(r=>({id:carried.get(r.id)||'D'+nextId++,...copy(r)}));
 const b={version:1,projectId,revision,previousFingerprint,reviewedBy,reviewedAt,source:brief.source,nextId,requirements};
 return freeze({...b,fingerprint:hash(b)});
}
const alias=s=>s.trim().replace(/[.!?;]+$/,'').replace(/^(?:include|require|support|enable|build|create|develop)\s+/i,'').trim().toLowerCase();
function dependencies(brief,pairs){
 const aliases=new Map();
 for(const {a,b} of pairs){const k=alias(b.evidence);if(!aliases.has(k))aliases.set(k,[]);aliases.get(k).push(a.id);}
 const links=[],seen=new Set();
 for(const m of brief.source.matchAll(/[^\r\n;.!?]+[.!?]?/g)){
  const evidence=m[0].trim(),start=m.index+m[0].indexOf(evidence);
  if(!evidence||/\b(?:maybe|might|could|if|unless|not|no|optional|assume|ignore|example|hypothetical|previous)\b/i.test(evidence)||/\?$/.test(evidence))continue;
  const hit=evidence.match(/^([a-z][a-z0-9 -]{0,79}?)\s+depends on\s+([a-z][a-z0-9 -]{0,79})\.?$/i);
  if(!hit)continue;
  const a=aliases.get(alias(hit[1])),b=aliases.get(alias(hit[2]));
  if(a?.length!==1||b?.length!==1||a[0]===b[0])continue;
  const k=a[0]+'>'+b[0];if(seen.has(k))continue;seen.add(k);
  links.push({from:a[0],to:b[0],evidence,span:[start,start+evidence.length],status:'proposed'});
 }
 return links;
}
function compare(base,brief,{projectId,completeRevision=false,matches=[]}={}){
 validateBaseline(base);validateBrief(brief);
 if(base.projectId!==projectId)throw Error('Baseline project mismatch');
 if(typeof completeRevision!=='boolean')throw Error('Invalid revision completeness');
 const out={status:brief.extractionMode==='review-only'?'unavailable':'advisory',baselineFingerprint:base.fingerprint,projectId,completeRevision,unchanged:[],additions:[],removals:[],modifications:[],unresolved:[],dependencies:[]};
 if(out.status==='unavailable')return freeze(out);
 const m=match(base,brief,matches),proposed='proposed';
 for(const {a,b,method} of m.pairs){
  const row={requirementId:a.id,before:{...a,span:[...a.span]},after:copy(b),method,status:key(a)===key(b)?'unchanged':proposed};
  out[row.status==='unchanged'?'unchanged':'modifications'].push(row);
 }
 const ambiguousFields=new Set(m.old.filter(a=>m.now.some(b=>a.field===b.field)).map(a=>a.field));
 for(const a of m.old){
  const row={requirementId:a.id,before:{...a,span:[...a.span]},status:proposed};
  if(!completeRevision||ambiguousFields.has(a.field)||brief.records.some(r=>r.status==='unclear'&&r.field===a.field)){
   out.unresolved.push({...row,status:'unresolved',reason:!completeRevision?'partial revision':'ambiguous or unclear replacement'});
  }else out.removals.push(row);
 }
 out.dependencies=dependencies(brief,m.pairs);
 for(const b of m.now){
  // A recognized relationship with exact evidence is reported as an edge, not a duplicate feature.
  if(b.field==='Features'&&out.dependencies.some(e=>e.span[0]===b.span[0]&&e.span[1]===b.span[1]))continue;
  const row={after:copy(b),status:proposed};
  if(ambiguousFields.has(b.field)||(scalar.has(b.field)&&base.requirements.some(a=>a.field===b.field)))out.unresolved.push({...row,status:'unresolved',reason:'ambiguous identity'});
  else out.additions.push(row);
 }
 return freeze(out);
}
function validateHistory(history,projectId){
 if(!Array.isArray(history)||history.length>20||JSON.stringify(history).length>400000)throw Error('Invalid or oversized history');
 let previous=null;
 for(const b of history){
  validateBaseline(b);
  if(b.projectId!==projectId)throw Error('History project mismatch');
  if(b.revision!==(previous?previous.revision+1:1)||b.previousFingerprint!==(previous?previous.fingerprint:null)||previous&&(b.nextId<previous.nextId||Date.parse(b.reviewedAt)<Date.parse(previous.reviewedAt)))throw Error('Invalid history lineage');
  if(previous){const active=new Set(previous.requirements.map(r=>r.id));for(const r of b.requirements)if(Number(r.id.slice(1))<previous.nextId&&!active.has(r.id))throw Error('History reuses retired identity');}
  previous=b;
 }
 return freeze(history.map(b=>({...payload(b),fingerprint:b.fingerprint})));
}
module.exports=Object.freeze({createBaseline,compare,validateHistory});
