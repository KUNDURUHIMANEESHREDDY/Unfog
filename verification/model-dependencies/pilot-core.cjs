'use strict';
// Offline structural pilot; human provenance, consent and reviewer independence
// are checked by the coordinator, not certified by this program.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {isDeepStrictEqual:equal}=require('node:util');
const {extractSemanticDependencies}=require('../../modules/semantic-dependency-research.cjs');
const {evaluateDependencyClaims}=require('../../modules/dependency-expression-evaluation.cjs');
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const packetHash=x=>sha(JSON.stringify(x));
const norm=x=>x.normalize('NFKC').trim().toLowerCase().replace(/\s+/gu,' ');
const id=x=>typeof x==='string'&&/^[a-z0-9][a-z0-9_-]{0,63}$/i.test(x);
const kinds=['positive','negative','exact-conflict','source-review','logical-review'];
const logicalKinds=['entailed-denial','overlap-review','qualifier-review','analysis-limit'];
const name=x=>typeof x==='string'&&/^[a-z][a-z0-9 -]{0,79}$/.test(x)&&norm(x)===x;
const meaningful=x=>typeof x==='string'&&x.trim().length>0&&x.length<=2000;
function knownDevelopment(){
 const set=new Set();
 for(const f of fs.readdirSync(path.join(__dirname,'fixtures')).filter(f=>f.endsWith('-synthetic.json'))){
  const data=JSON.parse(fs.readFileSync(path.join(__dirname,'fixtures',f)));
  for(const c of data.cases||[])if(typeof c.source==='string')set.add(norm(c.source));
 }
 return set;
}
function manifestCheck(m){
 if(!['human-pilot','synthetic-development'].includes(m?.mode)||!id(m.coordinator)||!Array.isArray(m.cases)||m.cases.length<5||m.cases.length>10)throw Error('Pilot requires mode, coordinator and 5-10 cases');
 const ids=new Set(),families=new Set(),sources=new Set(),known=m.mode==='human-pilot'?knownDevelopment():null;
 for(const c of m.cases){
  if(!id(c.id)||!id(c.family)||!id(c.author)||typeof c.source!=='string'||!c.source.trim()||c.source.length>12000||!meaningful(c.provenance))throw Error('Invalid source identity or provenance');
  const s=norm(c.source),i=norm(c.id),f=norm(c.family);
  if(ids.has(i)||sources.has(s))throw Error('Duplicate source or ID');
  if(families.has(f))throw Error('Duplicate family in pilot');
  ids.add(i);sources.add(s);families.add(f);
  const human=m.mode==='human-pilot';
  if(c.permissionCleared!==human||c.independentlyAuthored!==human)throw Error('Permission/authorship declarations inconsistent with pilot mode');
  if(known?.has(s))throw Error('Known synthetic development conversation cannot enter human pilot');
 }
}
function distinct(m,...ids){
 if(ids.some(x=>!id(x)))throw Error('Reviewer ID required');
 const all=ids.map(norm);
 if(new Set(all).size!==all.length||all.includes(norm(m.coordinator))||m.cases.some(c=>all.includes(norm(c.author))))throw Error('Distinct reviewer, author and coordinator identities required');
}
function blindPacket(m,reviewer){
 manifestCheck(m);distinct(m,reviewer);
 return {mode:m.mode,role:'reviewer',reviewer,cases:m.cases.map(c=>({id:c.id,source:c.source,sourceHash:sha(c.source),labels:[],completed:false}))};
}
function expressionCheck(s){
 if(typeof s!=='string'||s.length>4000)throw Error('Invalid expression');
 let i=0,leaves=0;
 function parse(depth){
  if(depth>8)throw Error('Expression depth exceeded');
  const group=s.slice(i).match(/^(and|or)\(/);
  if(group){
   i+=group[0].length;const parts=[parse(depth+1)];
   while(s[i]===','){i++;parts.push(parse(depth+1));}
   if(s[i++]!==')'||parts.length<2||new Set(parts).size!==parts.length||parts.some(p=>p.startsWith(group[1]+'(')))throw Error('Invalid expression group');
   return group[1]+'('+parts.sort().join(',')+')';
  }
  const m=s.slice(i).match(/^([a-z][a-z0-9 -]{0,79}):(required|included|approved)(?=[,)]|$)/);
  if(!m||!name(m[1])||++leaves>32)throw Error('Invalid expression leaf');
  i+=m[0].length;return m[0];
 }
 const key=parse(0);if(i!==s.length||key!==s)throw Error('Expression must be canonical');return key;
}
function spans(source,ev){
 if(!Array.isArray(ev)||!ev.length||ev.length>160)throw Error('Evidence required');
 const seen=new Set();
 return ev.map(e=>{
  if(!Array.isArray(e?.span)||e.span.length!==2||!e.span.every(Number.isInteger))throw Error('Invalid evidence span');
  const [a,b]=e.span;
  const split=i=>i>0&&i<source.length&&/[\uD800-\uDBFF]/.test(source[i-1])&&/[\uDC00-\uDFFF]/.test(source[i]);
  if(a<0||b<=a||b>source.length||split(a)||split(b)||source.slice(a,b)!==e.text||!e.text.trim()||seen.has(a+':'+b))throw Error('Invalid or duplicate source evidence');
  seen.add(a+':'+b);return a+':'+b;
 }).sort();
}
function labelKey(source,l){
 if(!l||!kinds.includes(l.kind))throw Error('Invalid label kind');
 const ev=spans(source,l.evidence);let key,detail=ev;
 if(l.kind==='source-review')key=[l.kind,ev];
 else if(l.kind==='logical-review'){
  if(!name(l.from)||!logicalKinds.includes(l.reason))throw Error('Invalid logical review');
  const p=spans(source,l.positiveEvidence),n=spans(source,l.negativeEvidence);
  if(!equal([...new Set([...p,...n])].sort(),ev)||equal(p,n))throw Error('Logical review evidence must preserve distinct claims');
  key=[l.kind,l.from,l.reason,p,n];detail=[ev,p,n];
 }else{
  if(!name(l.from))throw Error('Invalid dependent identity');
  expressionCheck(l.expressionKey);key=[l.kind,l.from,l.expressionKey];
  if(l.kind==='exact-conflict'){
   const p=spans(source,l.positiveEvidence),n=spans(source,l.negativeEvidence);
   // Shared antecedent evidence is allowed; the two claims cannot be identical.
   if(!equal([...new Set([...p,...n])].sort(),ev)||equal(p,n))throw Error('Conflict evidence must preserve opposing claims');
   detail=[ev,p,n];
  }
 }
 return {key:JSON.stringify(key),evidenceKey:JSON.stringify([key,detail]),kind:l.kind};
}
function checkReview(m,p,role){
 if(!p||p.mode!==m.mode||p.role!==role||!Array.isArray(p.cases)||p.cases.length!==m.cases.length)throw Error('Incomplete review packet');
 distinct(m,p.reviewer);
 const seen=new Set(),original=new Map(m.cases.map(c=>[c.id,c]));
 for(const c of p.cases){
  const src=original.get(c.id);
  if(!src||seen.has(c.id)||src.source!==c.source||sha(src.source)!==c.sourceHash)throw Error('Source identity or hash mismatch');
  seen.add(c.id);
  if(c.completed!==true||!Array.isArray(c.labels)||c.labels.length>160)throw Error('Incomplete review case');
  const keys=c.labels.map(l=>labelKey(c.source,l).key);
  if(new Set(keys).size!==keys.length)throw Error('Duplicate label');
  if(role==='adjudicator'&&!meaningful(c.rationale))throw Error('Adjudication rationale required');
 }
}
function adjudicationPacket(m,a,b,reviewer){
 manifestCheck(m);checkReview(m,a,'reviewer');checkReview(m,b,'reviewer');distinct(m,a.reviewer,b.reviewer,reviewer);
 const p=blindPacket(m,reviewer),A=new Map(a.cases.map(c=>[c.id,c])),B=new Map(b.cases.map(c=>[c.id,c]));
 return {...p,role:'adjudicator',reviewAHash:packetHash(a),reviewBHash:packetHash(b),cases:p.cases.map(c=>({...c,reviewA:structuredClone(A.get(c.id).labels),reviewB:structuredClone(B.get(c.id).labels),rationale:''}))};
}
function validateBundle(b){
 const {manifest:m,reviewA:a,reviewB:r,adjudicated:f}=b;
 manifestCheck(m);checkReview(m,a,'reviewer');checkReview(m,r,'reviewer');checkReview(m,f,'adjudicator');distinct(m,a.reviewer,r.reviewer,f.reviewer);
 if(f.reviewAHash!==packetHash(a)||f.reviewBHash!==packetHash(r))throw Error('Adjudication review hash mismatch');
 const A=new Map(a.cases.map(c=>[c.id,c.labels])),B=new Map(r.cases.map(c=>[c.id,c.labels]));
 for(const c of f.cases)if(!equal(c.reviewA,A.get(c.id))||!equal(c.reviewB,B.get(c.id)))throw Error('Adjudication comparison changed');
 return b;
}
function preflight(bytes,expected){
 if(typeof expected!=='string'||!(/^[a-f0-9]{64}$/).test(expected)||sha(bytes)!==expected)throw Error('Frozen bundle hash mismatch');
 if(bytes.length>32*1024*1024)throw Error('Bundle too large');
 return validateBundle(JSON.parse(bytes));
}
const ev=x=>({span:x.span,text:x.text});
const unique=xs=>[...new Map(xs.map(x=>[x.span.join(':'),ev(x)])).values()];
function predict(source){
 const out=extractSemanticDependencies(source),evaluation=evaluateDependencyClaims(source);
 if(out.approvalAutomation!=='locked'||evaluation.approvalAutomation!=='locked'||evaluation.decisions.some(d=>d.state==='conditions-met'))throw Error('Advisory safeguard failed');
 const rows=[];
 for(const [kind,claims] of [['positive',out.accepted],['negative',out.denials],['exact-conflict',out.conflicts]])for(const c of claims){
  const l={kind,from:c.from,expressionKey:c.expressionKey,evidence:c.evidence.map(ev)};
  if(kind==='exact-conflict'){l.positiveEvidence=c.positiveEvidence.map(ev);l.negativeEvidence=c.negativeEvidence.map(ev);}
  rows.push(l);
 }
 for(const r of out.reviews)rows.push({kind:'source-review',evidence:r.evidence.map(ev)});
 for(const d of evaluation.decisions)for(const c of d.conflicts)rows.push({kind:'logical-review',from:d.from,reason:c.kind,evidence:unique([...c.positiveEvidence,...c.negativeEvidence]),positiveEvidence:c.positiveEvidence.map(ev),negativeEvidence:c.negativeEvidence.map(ev)});
 return rows;
}
function counts(p,g){return {tp:[...p].filter(x=>g.has(x)).length,fp:[...p].filter(x=>!g.has(x)).length,fn:[...g].filter(x=>!p.has(x)).length};}
function metric(c){const {tp,fp,fn}=c;return {...c,precision:tp+fp?tp/(tp+fp):null,recall:tp+fn?tp/(tp+fn):null,f1:2*tp+fp+fn?2*tp/(2*tp+fp+fn):null};}
function measure(bundle){
 const b=validateBundle(bundle),rows=[],total=Object.fromEntries([...kinds,'evidence'].map(k=>[k,{tp:0,fp:0,fn:0}]));
 const A=new Map(b.reviewA.cases.map(c=>[c.id,c.labels])),B=new Map(b.reviewB.cases.map(c=>[c.id,c.labels]));
 for(const c of b.adjudicated.cases){
  const gold=c.labels.map(l=>labelKey(c.source,l)),before=process.hrtime.bigint();
  let predictions=[],pred=[],error=false;
  try{predictions=predict(c.source);pred=predictions.map(l=>labelKey(c.source,l));}catch{error=true;predictions=[];pred=[];}
  const scores={};
  for(const k of [...kinds,'evidence']){
   const set=xs=>new Set(xs.filter(l=>k==='evidence'||l.kind===k).map(l=>k==='evidence'?l.evidenceKey:l.key));
   const score=counts(set(pred),set(gold));scores[k]=score;for(const field of ['tp','fp','fn'])total[k][field]+=score[field];
  }
  const reviewerKeys=ls=>new Set(ls.map(l=>labelKey(c.source,l).evidenceKey));
  rows.push({id:c.id,predictions,scores,error,elapsedMs:Number(process.hrtime.bigint()-before)/1e6,reviewerAgreement:counts(reviewerKeys(A.get(c.id)),reviewerKeys(B.get(c.id)))});
 }
 return {mode:b.manifest.mode,cases:rows.length,errors:rows.filter(r=>r.error).length,metrics:Object.fromEntries(Object.entries(total).map(([k,v])=>[k,metric(v)])),rows,acceptanceAdmitted:false,humanReviewsVerified:0,requiresExternalHumanVerification:true,approvalAutomation:'locked'};
}
module.exports=Object.freeze({blindPacket,adjudicationPacket,preflight,measure});
