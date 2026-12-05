/* BriefCompiler v1 — conservative deterministic extraction, no network. */
(function(root){
'use strict';
const fields=[
 ['Deliverable',/\b(?:e-commerce (?:website|store)|website|web app(?:lication)?|mobile app(?:lication)?|dashboard|API|landing page|booking system|inventory system|report(?:ing)?|logo|brand identity|portfolio|chatbot|desktop app|automation|platform|database|integration|prototype)\b/gi,'What exactly should be delivered?'],
 ['Features',/\b(?:online payments?|payments?|checkout|product catalogue|product catalog|search|user registration|login|authentication|notifications?|export (?:to )?(?:PDF|CSV)|booking|inventory tracking|analytics|admin panel|dark mode|responsive (?:design|layout)|offline access|real-time tracking|file uploads?|accessibility|multi-language support|role-based access|email alerts?)\b/gi,'Which features are mandatory, optional or explicitly excluded?'],
 ['Deadline',/\b(?:\d{1,2}\s+(?:Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)(?:\s+\d{4})?|\d{4}-\d{2}-\d{2}|(?:within|in)\s+\d+\s+(?:days?|weeks?|months?))\b/gi,'What exact date must the project be delivered?'],
 ['Budget',/(?:₹\s*[\d,]+(?:\.\d+)?|\$\s*[\d,]+(?:\.\d+)?|\b(?:INR|USD|EUR)\s*[\d,]+(?:\.\d+)?)/gi,'What is the approved budget and payment schedule?'],
 ['Audience',/\b(?:for|used by|targeting)\s+(?:small businesses|students|teachers|customers|employees|patients|freelancers|administrators|retailers|parents|staff|shoppers|members)\b/gi,'Who will use the product, and what are their key tasks?'],
 ['Content ownership',/\b(?:client|we|you|customer)\s+(?:will supply|will provide|provides?|supplies?)\s+[^.!?\n;]{3,90}/gi,'Who provides content, images, data and approvals?'],
 ['Acceptance criteria',/\b(?:acceptance criteria|definition of done|success criteria|must pass|considered complete when|acceptance test)\s*[:\-]?\s+[^.!?\n;]{5,140}/gi,'What measurable checks will determine whether the work is accepted?']
];
const vague=[['Design expectations',/\b(?:modern|clean|premium|professional|beautiful|intuitive|user-friendly|sleek|simple|minimalist)\b/gi,'Which design references, brand guidelines or accessibility standards should we follow?'],['Delivery timing',/\b(?:ASAP|urgent(?:ly)?|soon|quickly|fast turnaround|next week|tomorrow|end of (?:the )?(?:week|month))\b/gi,'What exact deadline and timezone should we use?'],['Performance expectations',/\b(?:fast|scalable|high performance|efficient|seamless|robust|secure)\b/gi,'What measurable performance, capacity or security requirements apply?'],['Scope uncertainty',/\b(?:maybe|possibly|perhaps|if possible|not sure|etc\.?|some features|anything else|as needed|TBD|flexible|affordable)\b/gi,'Which of these possible expectations should become explicit requirements?']];

const allowed = new Set([...fields,...vague].map(([field])=>field));
// Only standalone, known document labels are structural. Never discard
// substantive text after a colon or unknown headings.
function isStructuralHeading(text){
 return typeof text==='string'&&/^(?:#{1,6}\s+)?(?:client clarification|original request|project brief|requirements|features|deliverables|scope|budget|deadline|acceptance criteria)\s*:\s*$/i.test(text.normalize('NFKC').trim());
}
function validateInput(source){
 if(typeof source!=='string'||!source.trim())throw Error('Paste a client request first.');
 if(source.length>20000)throw Error('Please keep the request under 20,000 characters.');
}
function context(source,start,end){
 const before=source.slice(0,start), after=source.slice(end);
 const boundary=Math.max(...['.','!','?','\n',';'].map(x=>before.lastIndexOf(x)));
 return {before:before.slice(boundary+1),after:after.split(/[.!?;\n]/)[0],question:/^[^.!;\n]*\?/.test(after)};
}
function uncertain(source,m){
 const c=context(source,m.index,m.index+m[0].length), before=c.before, after=c.after;
 return c.question || /\b(?:not|no|without|exclude[ds]?|never|avoid|don't|do not|doesn't|didn't|might|may|maybe|possibly|optional|if possible|consider|could|would like to consider|whether|unsure|not sure|ignore|example|hypothetical|instead of|rather than|unless)\b/i.test(before) || /\b(?:or|versus)\s*$/i.test(before) || /\b(?:either|alternatively)\b/i.test(before) || /^\s*(?:or\b|versus\b|if possible\b|optional\b|not required\b|not needed\b|is excluded\b|excluded\b|would be nice\b)/i.test(after) || /\b(?:don't|do not|does not|doesn't)\s+(?:need|want|require)\b/i.test(before) || /\b(?:not required|not needed|is excluded|is optional|are optional)\b/i.test(after);
}
function validateRecord(source,record){
 if(!record||typeof record!=='object'||!allowed.has(record.field)||!['confirmed','unclear'].includes(record.status))throw Error('Invalid extraction record');
 const {evidence,span,question}=record;
 if(typeof evidence!=='string'||!evidence.trim()||!Array.isArray(span)||span.length!==2||!span.every(Number.isInteger)||span[0]<0||span[1]>source.length||span[1]<=span[0]||source.slice(...span)!==evidence)throw Error('Invalid evidence span');
 if(record.status==='confirmed'){
  const pattern=fields.find(([field])=>field===record.field)?.[1];
  if(!pattern||!new RegExp('^(?:'+pattern.source+')$',pattern.flags.replace('g','')).test(evidence)||uncertain(source,{index:span[0],0:evidence}))throw Error('Unsupported confirmed candidate');
  if(question!==null)throw Error('Confirmed candidate must not contain an open question');
 }else if(typeof question!=='string'||!question.trim())throw Error('Unclear record needs a question');
 return Object.freeze({...record,span:Object.freeze([...span])});
}
function extract(source){
 validateInput(source);const records=[],seen=new Set();
 function add(status,field,m,q){const key=JSON.stringify([status,field,m[0].toLowerCase()]);if(seen.has(key))return;seen.add(key);records.push(validateRecord(source,{status,field,evidence:m[0],span:[m.index,m.index+m[0].length],question:status==='confirmed'?null:q}));}
 for(const [field,pattern,q] of fields)for(const m of source.matchAll(pattern))add(uncertain(source,m)?'unclear':'confirmed',field,m,q);
 for(const [field,pattern,q] of vague)for(const m of source.matchAll(pattern))add('unclear',field,m,q);
 return records;
}
const api={extract,validateRecord,validateInput,uncertain,fields,isStructuralHeading};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.BriefCompiler=api;
})(typeof globalThis!=='undefined'?globalThis:this);
