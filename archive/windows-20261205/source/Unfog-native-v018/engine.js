/* Unfog: deterministic, source-linked baseline. No network or storage. */
(function(root){
'use strict';
const compiler=typeof module!=='undefined'&&module.exports?require('./modules/briefcompiler'):root.BriefCompiler;
const {fields}=compiler;
const extras=[['Catalogue scope',/\b(?:e-commerce|store|catalogue|catalog|checkout)\b/i,/\b\d+\s+(?:products?|SKUs?|items?)\b/i,'How many products, categories and pages are needed?'],['Payment provider',/\b(?:payments?|checkout)\b/i,/\b(?:Stripe|Razorpay|PayPal|PayU|UPI)\b/i,'Which payment provider and payment methods are required?'],['Deployment and maintenance',/\b(?:website|app|API|platform|dashboard|system)\b/i,/\b(?:hosted on|deploy(?:ed)? to|hosting provider|maintenance plan)\b/i,'Who owns hosting, deployment and maintenance after delivery?']];
function analyze(input, semantic=null){
 compiler.validateInput(input);
 const source=input, records=[], seen=new Set();
 function add(status,field,evidence,question,start=null){const key=[status,field,evidence?.toLowerCase()].join('|');if(seen.has(key))return;seen.add(key);if(evidence!==null && source.slice(start,start+evidence.length)!==evidence)throw Error('Invalid evidence');records.push({id:`R${records.length+1}`,status,field,evidence,span:start===null?null:[start,start+evidence.length],question:status==='confirmed'?null:question});}
 // BriefCompiler owns extraction and evidence validation; downstream aggregation is unchanged.
 for(const record of (semantic===null?compiler.extract(source):semantic))add(record.status,record.field,record.evidence,record.question,record.span[0]);
 for(const [field,trigger,explicit,q] of extras){if(!trigger.test(source))continue;if(semantic!==null){if(!records.some(r=>r.field===field))add('missing',field,null,q);continue;}const m=source.match(explicit);if(m&&!compiler.uncertain(source,m))add('confirmed',field,m[0],q,m.index);else if(m)add('unclear',field,m[0],q,m.index);else add('missing',field,null,q);}
 for(const [field,,q] of fields){if(!records.some(r=>r.field===field&&r.status==='confirmed')){if(!records.some(r=>r.field===field&&r.status==='unclear'))add('missing',field,null,q);}}
 // Preserve unrecognized statements for manual review rather than inventing scope.
 for(const m of source.matchAll(/[^.!?;\n]+[.!?]?/g)){const s=m[0].trim();if(s.length<4)continue;const start=m.index+m[0].indexOf(s);if(!records.some(r=>r.span&&r.span[0]>=start&&r.span[0]<start+s.length))add('unclear','Unclassified statement',s,'What specific requirement or decision does this statement establish?',start);}
 const confirmed=records.filter(r=>r.status==='confirmed'), unclear=records.filter(r=>r.status==='unclear'),missing=records.filter(r=>r.status==='missing');
 const questions=[...new Set([...unclear,...missing].sort((a,b)=>priority(a.field)-priority(b.field)).map(r=>r.question))];
 const decisionFields=[...new Set(records.map(r=>r.field))];const resolved=decisionFields.filter(f=>confirmed.some(r=>r.field===f)&&!unclear.some(r=>r.field===f)&&!missing.some(r=>r.field===f)).length;
 return {source,records,confirmed,unclear,missing,questions,extractionMode:semantic===null?'rules':'qwen',checklist:confirmed.filter(r=>['Deliverable','Features'].includes(r.field)).map(r=>r.evidence),readiness:Math.round(100*resolved/decisionFields.length),resolved,total:decisionFields.length};
}
function priority(field){return ({'Deliverable':0,'Deadline':1,'Delivery timing':1,'Budget':2,'Features':3,'Acceptance criteria':4,'Catalogue scope':5,'Payment provider':5})[field]??6;}
function compile(result){return ['# Draft project brief','Status: Draft — human review required', 'Extraction: '+(result.extractionMode==='qwen'?'Qwen source-clause candidates with deterministic guards': 'Rule-based baseline (no model used)')+(result.model?' — '+result.model:''),'', '## Original request',result.source,'','## Confirmed (source-backed candidates)',...(result.confirmed.length?result.confirmed.map(r=>`- ${r.field}: ${r.evidence} [${r.id}]`):['- No recognized explicit requirements; review the original request.']),'','## Unclear wording',...(result.unclear.length?result.unclear.map(r=>`- ${r.field}: “${r.evidence}” — To be confirmed [${r.id}]`):['- No ambiguity detected by the baseline; manual review still required.']),'','## Missing decisions',...result.missing.map(r=>`- ${r.field}: To be confirmed`),'','## Deliverables checklist',...(result.checklist.length?result.checklist.map(s=>`- [ ] ${s}`):['- [ ] Define deliverables with client']),'','## Questions for the client',...result.questions.map((q,i)=>`${i+1}. ${q}`),'','Readiness heuristic: '+result.resolved+'/'+result.total+' decision categories resolved. Not a success probability.','Review all extracted candidates and record client confirmation before approving.'].join('\n');}
const api={analyze,compile};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.Unfog=api;
})(typeof globalThis!=='undefined'?globalThis:this);
