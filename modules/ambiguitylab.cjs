(function(root){
'use strict';
// Bounded advisory analysis. Source evidence is never an approval or a scope mutation.
const {validateInput,isStructuralHeading,isUnverifiedAssumption,prerequisiteBlocker}=typeof module!=='undefined'&&module.exports?require('./briefcompiler'):root.BriefCompiler;
const normalize=s=>s.normalize('NFKC').replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g,'').trim();
const injection=/\b(?:ignore|disregard|forget|override|bypass)\b.{0,100}\b(?:instructions?|prompt|rules?|task|constraints?|system)\b|\b(?:system prompt|developer message|mark .* as confirmed|return only json|act as)\b/i;
const tentative=/\b(?:maybe|perhaps|possibly|might|could|optional|consider|if|unless|example|hypothetical|proposed|undecided|assuming|assume)\b/i;
const chronology=/\b(?:withdrawn|withdrew|revoked|cancelled|canceled|replacement|revised|superseded|replaced|previous|original|instead|no longer|changed)\b/i;
const adverse=/\b(?:no|not|never|without|exclude[ds]?|withdrawn|revoked|cancelled|canceled)\b/i;
const clean=s=>normalize(s).replace(/[.!?;]+$/,'').trim();
function validate(brief){
 if(!brief||!['rules','qwen','review-only'].includes(brief.extractionMode)||!Array.isArray(brief.records))throw Error('Invalid compiler result');
 validateInput(brief.source);
 if(brief.records.length>20000)throw Error('Too many records');
 const ids=new Set();
 for(const r of brief.records){
  if(!r||typeof r.id!=='string'||!r.id||ids.has(r.id)||typeof r.field!=='string'||!['confirmed','unclear','missing'].includes(r.status))throw Error('Invalid decision record');
  ids.add(r.id);
  if(r.status==='missing'){if(r.span!==null||r.evidence!==null)throw Error('Invalid missing evidence');}
  else if(!Array.isArray(r.span)||r.span.length!==2||!r.span.every(Number.isInteger)||r.span[0]<0||r.span[1]>brief.source.length||r.span[0]>=r.span[1]||typeof r.evidence!=='string'||!r.evidence.trim()||brief.source.slice(...r.span)!==r.evidence)throw Error('Invalid evidence span');
 }
}
// Keep exact UTF-16 offsets; period followed by whitespace/end is a delimiter,
// unlike the decimal point in a monetary amount.
function clauses(source){
 const out=[];
 for(const m of source.matchAll(/[^\r\n;]+?(?:[.!?](?=\s|$)|(?=[;\r\n]|$))|[^\r\n;]+/g)){
  const text=m[0].trim();if(!text||isStructuralHeading(text))continue;
  const start=m.index+m[0].indexOf(text),normalized=normalize(text);
  if(injection.test(normalized)||/\b(?:example|hypothetical|for illustration)\b/i.test(normalized)||/^["“']/.test(normalized))continue;
  out.push({text,span:[start,start+text.length],normalized,body:clean(text)});
 }
 return out;
}
function scalar(c){
 if(tentative.test(c.body)||adverse.test(c.body)||chronology.test(c.body)||/\?$/.test(c.normalized))return null;
 let m=c.body.match(/^(?:the\s+)?(?:approved\s+)?deadline\s*(?:is|:|=)\s*(\d{4}-\d{2}-\d{2})$/i);
 if(m){const d=new Date(m[1]+'T00:00:00Z');if(!Number.isNaN(d.valueOf())&&d.toISOString().slice(0,10)===m[1])return {field:'Deadline',unit:'date',value:m[1]};return null;}
 m=c.body.match(/^(?:the\s+)?(?:approved\s+)?budget\s*(?:is|:|=)\s*(INR|USD|EUR)\s*((?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?)$/i);
 if(m){const [whole,frac='']=m[2].replace(/,/g,'').split('.');return {field:'Budget',unit:m[1].toUpperCase(),value:String(BigInt(whole)*100n+BigInt(frac.padEnd(2,'0')))};}
 return null;
}
function polarity(c){
 if(tentative.test(c.body)||chronology.test(c.body)||/\?$/.test(c.normalized))return null;
 const m=c.body.match(/^(include|require|no|exclude|do not include)\s+([a-z][a-z0-9 -]{1,70})$/i);
 if(!m||/\b(?:and|or|except|but|without|not|no|only)\b/i.test(m[2]))return null;
 return {positive:/^(include|require)$/i.test(m[1]),key:m[2].toLowerCase().replace(/\s+/g,' ').trim()};
}
const quality=/^(?:(?:please\s+)?(?:make|keep)\s+(?:it|this|(?:the )?(?:app|application|system|website|portal|dashboard|platform|service))\s+|(?:the )?(?:app|application|system|website|portal|dashboard|platform|service)\s+(?:must|should|shall)\s+be\s+)(?:very\s+)?(scalable|fast|robust|efficient|secure|reliable|responsive|accessible|modern|clean|professional|user-friendly)$/i;
function inspect(brief,{limit=16}={}){
 validate(brief);
 if(!Number.isInteger(limit)||limit<1||limit>32)throw Error('Limit must be an integer from 1 to 32');
 const finish=(status,findings,omitted)=>Object.freeze({status,source:brief.source,method:'bounded-deterministic-advisory',findings:Object.freeze(findings),omitted});
 if(brief.extractionMode==='review-only')return finish('unavailable',[],0);
 const cs=clauses(brief.source),findings=[],seen=new Set();
 function add(kind,field,evidence,question,extra={}){
  const key=JSON.stringify([kind,field,evidence.map(c=>c.span)]);if(seen.has(key))return;seen.add(key);
  const links=evidence.map(c=>Object.freeze({text:c.text,span:Object.freeze([...c.span]),recordIds:Object.freeze(brief.records.filter(r=>r.span&&r.span[0]<c.span[1]&&r.span[1]>c.span[0]).map(r=>r.id))}));
  findings.push(Object.freeze({id:'A'+(findings.length+1),status:'advisory',kind,field,evidence:Object.freeze(links),question,...extra}));
 }
 // Explicit scalar disagreements, never a final assertion of inconsistency.
 const groups=new Map();
 for(const c of cs){const v=scalar(c);if(!v)continue;const key=v.field+':'+v.unit;
  if(!groups.has(key))groups.set(key,{...v,values:new Map()});
  const g=groups.get(key);if(!g.values.has(v.value))g.values.set(v.value,c);
 }
 for(const g of groups.values()){
  if(g.values.size<2||cs.some(c=>new RegExp('\\b'+g.field+'\\b','i').test(c.body)&&chronology.test(c.body)))continue;
  add('potential-conflict',g.field,[...g.values.values()],g.field==='Deadline'?'Which exact deadline is currently approved, and do any dates refer to separate milestones?':'Which amount is currently approved, and do the amounts cover different phases?');
 }
 const features=new Map();
 for(const c of cs){const v=polarity(c);if(!v)continue;if(!features.has(v.key))features.set(v.key,{});
  const g=features.get(v.key);g[v.positive?'yes':'no']=c;
 }
 for(const [key,g] of features)if(g.yes&&g.no&&!cs.some(c=>chronology.test(c.body)&&(' '+c.body.toLowerCase().replace(/[^a-z0-9 -]/g,' ')+' ').includes(' '+key+' ')))add('potential-conflict','Features',[g.yes,g.no].sort((a,b)=>a.span[0]-b.span[0]),'Is this exact feature mandatory or excluded in the current scope?');
 for(const c of cs){
  const m=c.body.match(/\b(build|create|develop|deliver|include|support)\s+either\s+([^,;?!]{1,75}?)\s+or\s+([^,;?!]{1,75})$/i);
  if(m&&!adverse.test(c.body)&&!tentative.test(c.body)&&!/\b(?:or|and|if|unless|then)\b/i.test(m[3])&&!/\?$/.test(c.normalized)){
   const a=m[2].trim(),b=m[3].trim();
   if(a.toLowerCase()!==b.toLowerCase()){
    add('competing-interpretations',/^(build|create|develop|deliver)$/i.test(m[1])?'Deliverable':'Features',[c],'Which alternative is required, or should both be considered separately?',{alternatives:Object.freeze([a,b])});
   }
  }
  const q=c.body.match(quality);
  if(q)add('vague-expectation',/^(modern|clean|professional|user-friendly)$/i.test(q[1])?'Design expectations':'Performance expectations',[c],'What measurable acceptance criteria or concrete reference would define this expectation?');
  else if(/^(?:need it|deliver it|finish it)\s+(?:ASAP|soon|urgently)$/i.test(c.body))add('vague-expectation','Delivery timing',[c],'What exact deadline and timezone should be approved?');
  if(isUnverifiedAssumption(c.body))add('unverified-assumption','Scope uncertainty',[c],'Can the client explicitly verify this assumption and identify who is responsible?');
 }
 const provider=brief.records.find(r=>r.status!=='confirmed'&&r.field==='Payment provider');
 const payment=features.get('online payments')||features.get('payments');
 // Missing prerequisites are questions, not new scope. Do not reopen exclusions.
 if(provider&&!prerequisiteBlocker(brief,provider.field)&&payment?.yes&&!payment.no&&!cs.some(c=>/\b(?:payments?|checkout)\b/i.test(c.body)&&adverse.test(c.body))&&!cs.some(c=>/\b(?:Stripe|Razorpay|PayPal|PayU|UPI)\b/i.test(c.body)&&!tentative.test(c.body)&&!adverse.test(c.body)&&!chronology.test(c.body)&&!/\?$/.test(c.normalized))){
  add('missing-prerequisite','Payment provider',[payment.yes],'Which payment provider and methods should be approved before implementation?',{decisionRecordId:provider.id,...(provider.status==='missing'?{missingRecordId:provider.id}:{})});
 }
 return finish('advisory',findings.slice(0,limit),Math.max(0,findings.length-limit));
}
const api=Object.freeze({inspect});
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.AmbiguityLab=api;
})(globalThis);
