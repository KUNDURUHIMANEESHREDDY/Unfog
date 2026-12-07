/* Unfog: deterministic, source-linked baseline. No network or storage. */
(function(root){
'use strict';
const compiler=typeof module!=='undefined'&&module.exports?require('./modules/briefcompiler'):root.BriefCompiler;
const {fields}=compiler;
const extras=[['Catalogue scope',/\b(?:e-commerce|store|catalogue|catalog|checkout)\b/i,/\b\d+\s+(?:products?|SKUs?|items?)\b/i,'How many products, categories and pages are needed?'],['Payment provider',/\b(?:payments?|checkout)\b/i,/\b(?:Stripe|Razorpay|PayPal|PayU|UPI)\b/i,'Which payment provider and payment methods are required?'],['Deployment and maintenance',/\b(?:website|app|API|platform|dashboard|system)\b/i,/\b(?:hosted on|deploy(?:ed)? to|hosting provider|maintenance plan)\b/i,'Who owns hosting, deployment and maintenance after delivery?']];
// Suppress only a generated prerequisite for an exclusively excluded payment
// feature. A mixed, conditional or competing mention still needs review.
function paymentsExclusivelyExcluded(source){
 const mentions=compiler.sourceSentenceSpans(source).map(m=>m[0].normalize('NFKC').trim()).filter(s=>/\b(?:payments?|checkout)\b/i.test(s));

 return mentions.length>0&&mentions.every(compiler.isExplicitPaymentExclusion);
}
function analyze(input, semantic=null, background=[]){
 compiler.validateInput(input);
 const source=input, records=[], seen=new Set();
 // Optional research-only exact-sentence exclusions. Default callers pass none.
 // Do not allow partial, fabricated or overlapping background to hide scope.
 if(!Array.isArray(background)||(semantic===null&&background.length))throw Error('Invalid background input');
 const backgroundKeys=new Set();
 if(background.length){
  const sentences=compiler.sourceSentenceSpans(source).map(m=>{const text=m[0].trim(),start=m.index+m[0].indexOf(text);return [start,start+text.length,text];});
  for(const x of background){
   if(!x||!Array.isArray(x.span)||x.span.length!==2||typeof x.evidence!=='string'||!sentences.some(([a,b,t])=>a===x.span[0]&&b===x.span[1]&&t===x.evidence))throw Error('Invalid background evidence');
   const key=x.span.join(':');
   if(backgroundKeys.has(key)||semantic.some(r=>r.span&&r.span[0]<x.span[1]&&x.span[0]<r.span[1]))throw Error('Overlapping background evidence');
   backgroundKeys.add(key);
  }
 }

 function add(status,field,evidence,question,start=null,speaker=null,decisionEvidence=null){if(evidence!==null&&source.slice(start,start+evidence.length)!==evidence)throw Error('Invalid evidence');if(compiler.isStructuralHeading(evidence)||(semantic!==null&&(compiler.isContextualPreamble(evidence)||compiler.isConversationFiller(evidence))))return;const key=[status,field,evidence?.toLowerCase(),speaker].join('|');if(seen.has(key))return;seen.add(key);records.push({id:`R${records.length+1}`,status,field,evidence,span:start===null?null:[start,start+evidence.length],question:status==='confirmed'?null:question,...(speaker?{speaker}:{}),...(decisionEvidence?{decisionEvidence}:{})});}
 // BriefCompiler owns extraction and evidence validation; semantic aggregation also excludes context-only preambles.
 for(const record of (semantic===null?compiler.extract(source):semantic))add(record.status,record.field,record.evidence,record.question,record.span[0],record.speaker,record.decisionEvidence);
 for(const [field,trigger,explicit,q] of extras){if(!trigger.test(source)||(field==='Payment provider'&&paymentsExclusivelyExcluded(source)))continue;if(semantic!==null){if(!records.some(r=>r.field===field))add('missing',field,null,q);continue;}const m=source.match(explicit);if(m&&!compiler.uncertain(source,m))add('confirmed',field,m[0],q,m.index);else if(m)add('unclear',field,m[0],q,m.index);else add('missing',field,null,q);}
 for(const [field,,q] of fields){if(!records.some(r=>r.field===field&&r.status==='confirmed')){if(!records.some(r=>r.field===field&&r.status==='unclear'))add('missing',field,null,q);}}
 // Preserve unrecognized statements for manual review rather than inventing scope.
 for(const m of (semantic===null?source.matchAll(/[^.!?;\n]+[.!?]?/g):compiler.sourceSentenceSpans(source))){const s=m[0].trim();if(s.length<4)continue;const start=m.index+m[0].indexOf(s);if(backgroundKeys.has(start+':'+(start+s.length)))continue;if(!records.some(r=>r.span&&(semantic===null?r.span[0]>=start&&r.span[0]<start+s.length:r.span[0]<start+s.length&&r.span[1]>start)))add('unclear','Unclassified statement',s,'What specific requirement or decision does this statement establish?',start);}
 const confirmed=records.filter(r=>r.status==='confirmed'), unclear=records.filter(r=>r.status==='unclear'),missing=records.filter(r=>r.status==='missing');
 const questions=clarificationPlan({source,records}).active;
 const decisionFields=[...new Set(records.map(r=>r.field))];const resolved=decisionFields.filter(f=>confirmed.some(r=>r.field===f)&&!unclear.some(r=>r.field===f)&&!missing.some(r=>r.field===f)).length;
 return {source,records,confirmed,unclear,missing,questions,...(background.length?{background:background.map(x=>({evidence:x.evidence,span:[...x.span]}))}:{}),extractionMode:semantic===null?'rules':'qwen',checklist:confirmed.filter(r=>['Deliverable','Features'].includes(r.field)).map(r=>r.evidence),readiness:Math.round(100*resolved/decisionFields.length),resolved,total:decisionFields.length};
}
// Automatic failure recovery is a review-only artifact, never confirmed scope.
function reviewOnly(input){const baseline=analyze(input);const candidates=baseline.records.filter(r=>r.span!==null).map(r=>({...r,status:'unclear',question:r.question||'Confirm this candidate with the client; automatic verification did not complete.'}));return {...analyze(input,candidates),extractionMode:'review-only'};}
function clarificationPlan(brief){
 const records=brief.records||[...brief.confirmed,...brief.unclear,...brief.missing];
 const b={...brief,records};
 const graph=compiler.dependencySchedule(b);
 const active=graph.rootQuestions.map(q=>q.question),deferred=[...graph.deferred];
 for(const r of records.filter(r=>r.status!=='confirmed').sort((a,b)=>priority(a.field)-priority(b.field))){
  if(Object.hasOwn(graph.recordReasons,r.id))continue;
  const reason=compiler.prerequisiteBlocker(b,r.field);
  if(reason){if(!deferred.some(d=>d.field===r.field))deferred.push({field:r.field,reason});}
  else if(r.question&&!active.includes(r.question))active.push(r.question);
 }
 return {active,deferred,rootQuestions:graph.rootQuestions,recordReasons:graph.recordReasons};
}
function questionForRecord(brief,record,plan=clarificationPlan(brief)){
 return plan.recordReasons[record.id]||compiler.prerequisiteBlocker(brief,record.field)||record.question;
}
function priority(field){return ({'Deliverable':0,'Deadline':1,'Delivery timing':1,'Budget':2,'Features':3,'Acceptance criteria':4,'Catalogue scope':5,'Payment provider':5})[field]??6;}
function compile(result){const plan=clarificationPlan(result);return ['# Draft project brief','Status: Draft — human review required', 'Extraction: '+(result.extractionMode==='review-only'?'Review-only fallback — automatic verification failed; no confirmed scope':result.extractionMode==='qwen'?'Qwen source-clause candidates with deterministic guards': 'Rule-based baseline (no model used)')+(result.model?' — '+result.model:''),'', '## Original request',result.source,'','## Confirmed (source-backed candidates)',...(result.confirmed.length?result.confirmed.map(r=>`- ${r.field}: ${r.evidence} [${r.id}]`):['- No recognized explicit requirements; review the original request.']),'','## Unclear wording',...(result.unclear.length?result.unclear.map(r=>`- ${r.field}: “${r.evidence}” — To be confirmed [${r.id}]`):['- No ambiguity detected by the baseline; manual review still required.']),'','## Missing decisions',...result.missing.map(r=>`- ${r.field}: To be confirmed`),'','## Deliverables checklist',...(result.checklist.length?result.checklist.map(s=>`- [ ] ${s}`):['- [ ] Define deliverables with client']),'',...(plan.deferred.length?['## Deferred decisions',...plan.deferred.map(d=>'- '+d.field+': '+d.reason),'']:[]),'## Questions for the client',...plan.active.map((q,i)=>`${i+1}. ${q}`),'','Readiness heuristic: '+result.resolved+'/'+result.total+' decision categories resolved. Not a success probability.','Review all extracted candidates and record client confirmation before approving.'].join('\n');}
const api={analyze,compile,reviewOnly,clarificationPlan,questionForRecord,prerequisiteBlocker:compiler.prerequisiteBlocker};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Unfog=api;
})(typeof globalThis!=='undefined'?globalThis:this);
