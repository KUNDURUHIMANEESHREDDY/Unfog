(function(root){
'use strict';
// Advisory decisions only. No network, persistence, model-generated text or approval writes.
const {validateInput,isStructuralHeading}=typeof module!=='undefined'&&module.exports?require('./briefcompiler'):root.BriefCompiler;
const choices=Object.freeze({
 'Design expectations':['Adapt an existing design system','Create a custom design direction','Which design reference and review criteria should we follow?'],
 'Delivery timing':['Prioritize an initial usable release','Deliver the complete agreed scope together','What exact deadline and release scope should we agree?'],
 'Deadline':['Agree a single delivery date','Agree staged delivery milestones','What deadline and milestones are approved?'],
 'Budget':['Set a fixed scope and price','Agree a capped time-based estimate','What budget and pricing arrangement are approved?'],
 'Deliverable':['Agree a minimum usable deliverable','Agree a broader deliverable after scoping','What exact deliverable should the client approve?'],
 'Features':['Keep optional features outside the initial scope','Consider additional features after explicit approval','Which features are mandatory, optional or excluded?'],
 'Scope uncertainty':['Defer the proposed addition','Review the proposed addition for a separate scope decision','Should this proposal be excluded, deferred or separately approved?'],
 'Audience':['Design for one primary user group','Support multiple defined user groups','Which user groups and tasks should be supported?'],
 'Content ownership':['Client supplies approved content','Agree separate content preparation work','Who supplies and approves the content?'],
 'Acceptance criteria':['Agree functional acceptance checks','Agree functional and measurable quality checks','Which measurable checks determine acceptance?'],
 'Performance expectations':['Agree a baseline service target','Agree explicit load and quality targets','What measurable performance or quality target is required?'],
 'Catalogue scope':['Agree a limited initial catalogue','Agree a larger catalogue with migration needs','Which catalogue size and content responsibilities are approved?'],
 'Payment provider':['Client selects a provider','Evaluate providers before agreeing one','Which payment provider and methods should be approved?'],
 'Deployment and maintenance':['Client manages hosting after handoff','Agree hosting and maintenance as separate work','Who owns deployment, hosting and maintenance?']
});
const unsafe=/\b(?:ignore|disregard|override|bypass|forget)\b.{0,100}\b(?:instructions?|prompt|rules?|task|system|constraints?)\b|\b(?:system prompt|developer message|mark .* as confirmed|return only json|act as)\b/i;
const adverse=/\b(?:no|not|never|without|exclude[ds]?|excluded|withdrawn|revoked|cancelled|canceled|remove[d]?|rejected|contradict(?:ed|ion)?)\b/i;
const optional=/\b(?:maybe|perhaps|possibly|optional|might|consider(?:ing)?|could|if possible|would be nice)\b/i;
const vagueDesign=/\b(?:modern|clean|premium|professional|beautiful|intuitive|user-friendly|sleek|minimalist)\b/i;
const vagueTiming=/\b(?:ASAP|urgent(?:ly)?|soon|quickly|fast turnaround|tomorrow|next week)\b/i;
const vaguePerformance=/\b(?:fast|scalable|efficient|robust|high performance|seamless)\b/i;
const normalized=s=>s.normalize('NFKC').replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g,'');
function context(source,span){
 const [a,b]=span;
 const start=Math.max(...['.','!','?',';','\n'].map(c=>source.lastIndexOf(c,a-1)))+1;
 const ends=['.','!','?',';','\n'].map(c=>source.indexOf(c,b)).filter(i=>i>=0);
 const end=/[.!?;\n]/.test(source[b-1])?b:ends.length?Math.min(...ends):source.length;
 return normalized(source.slice(start,end));
}
function validate(brief){
 if(!brief||typeof brief!=='object'||!Array.isArray(brief.records)||!['rules','qwen','review-only'].includes(brief.extractionMode))throw Error('Invalid compiler result');
 validateInput(brief.source);
 if(brief.records.length>20000)throw Error('Too many decision records');
 const ids=new Set();
 for(const r of brief.records){
  if(!r||typeof r.id!=='string'||!r.id||ids.has(r.id)||typeof r.field!=='string'||!r.field||!['confirmed','unclear','missing'].includes(r.status))throw Error('Invalid decision record');
  ids.add(r.id);
  if(r.status==='missing'){if(r.span!==null||r.evidence!==null)throw Error('Invalid missing evidence');continue;}
  if(!Array.isArray(r.span)||r.span.length!==2||!r.span.every(Number.isInteger)||r.span[0]<0||r.span[1]>brief.source.length||r.span[0]>=r.span[1]||typeof r.evidence!=='string'||!r.evidence.trim()||brief.source.slice(...r.span)!==r.evidence)throw Error('Invalid evidence span');
 }
}
function category(r,source){
 if(r.status==='missing')return Object.hasOwn(choices,r.field)?r.field:null;
 const text=context(source,r.span);
 if(isStructuralHeading(r.evidence)||unsafe.test(text)||adverse.test(text))return null;
 if(['Design expectations','Delivery timing','Performance expectations'].includes(r.field))return r.field;
 if(vagueTiming.test(text)&&!vagueDesign.test(text))return 'Delivery timing';
 if(vagueDesign.test(text)&&!vagueTiming.test(text))return 'Design expectations';
 if(vaguePerformance.test(text)&&!vagueDesign.test(text)&&!vagueTiming.test(text))return 'Performance expectations';
 if(optional.test(text))return 'Scope uncertainty';
 return null; // unresolved contradictions, unidentified clauses and exclusions need manual review
}
function simulate(brief,{limit=12}={}){
 validate(brief);
 if(!Number.isInteger(limit)||limit<1||limit>24)throw Error('Limit must be an integer from 1 to 24');
 const finish=(status,decisions,omitted,manualReviewCount)=>Object.freeze({status,source:brief.source,method:'deterministic-advisory',decisions:Object.freeze(decisions),omitted,manualReviewCount});
 if(brief.extractionMode==='review-only')return finish('unavailable',[],0,0);
 const open=brief.records.filter(r=>r.status!=='confirmed');
 const confirmedFields=new Set(brief.records.filter(r=>r.status==='confirmed').map(r=>r.field));
 const decisions=[],seen=new Set();
 let manual=0;
 for(const r of open.sort((a,b)=>Number(a.status==='missing')-Number(b.status==='missing'))){
  if(r.status==='missing'&&confirmedFields.has(r.field)){manual++;continue;}
  if(r.status==='missing'&&r.field==='Payment provider'&&!brief.records.some(x=>x.status==='confirmed'&&x.field==='Features'&&/\b(?:payments?|checkout)\b/i.test(x.evidence)&&!adverse.test(context(brief.source,x.span))&&!unsafe.test(context(brief.source,x.span)))){manual++;continue;}
  const field=category(r,brief.source);
  if(!field){manual++;continue;}
  const key=JSON.stringify([field,r.status,r.evidence]);
  if(seen.has(key))continue;seen.add(key);
  const [a,b,question]=choices[field];
  decisions.push(Object.freeze({recordId:r.id,field,origin:r.status,evidence:r.evidence,span:r.span?Object.freeze([...r.span]):null,alternatives:Object.freeze([a,b].map(label=>Object.freeze({label,status:'hypothetical'}))),question}));
 }
 return finish('advisory',decisions.slice(0,limit),Math.max(0,decisions.length-limit),manual);
}
const api=Object.freeze({simulate});
if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ClientTwin=api;
})(globalThis);
