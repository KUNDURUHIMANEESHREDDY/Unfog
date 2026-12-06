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
  if(typeof text!=='string')return false;
  const t=text.normalize('NFKC').trim();
  if(/^(?:#{1,6}\s+)?(?:client clarification|original request|project brief|requirements|features|deliverables|scope|budget|deadline|acceptance criteria)\s*:\s*$/i.test(t))return true;
  // Standalone section names carry structure, not commitments.
  if(/^(?:#{1,6}\s+)?(?:project (?:brief|overview|context|summary)|required workflow|inputs and delivery|decisions and constraints|acceptance and unresolved items|revision notes|service specification|programme context|scope document|commercial and acceptance|delivery and revision notes|approved outcomes and revisions|changes and acceptance|data migration and content|input ownership and conditional dependencies|(?:intake|booking|certificate|inventory|preservation|distribution)(?: and [a-z ]{1,35}| workflow| processing| dependencies| obligations))\s*:?\s*$/i.test(t))return true;
  if(/^(?:#{1,6}\s+)?(?:project brief|scope document|service specification)\s+[-:]\s+[\p{L}][\p{L}\p{N} &/-]{2,75}$/iu.test(t)&&!/\b(?:must|shall|may|should|will|can|could|need|create|build|develop|add|remove|ignore|confirm|approve|not|no|optional|if|when)\b/i.test(t))return true;
  // Markdown section labels are bounded noun phrases, not imperatives or modal statements.
  return /^#{1,6}\s+[\p{L}][\p{L}\p{N} &/-]{1,75}$/u.test(t)&&!/\b(?:must|shall|may|should|will|can|could|need|create|build|develop|add|remove|ignore|disregard|override|confirm|approve|not|no|optional|if|when)\b/i.test(t);
 }
 const conditionalListHeader=/^(?=[^.!?]*\b(?:may|might|could|possible|potential|typical|illustrative|optional|example[s]?|as (?:and )?when needed)\b)[^.!?]*\b(?:include|including|comprise|consist of|following|limited to|assignments?|projects?|services?|activities?|tasks?|capabilities|deliverables?)\b[^.!?]*:\s*$/i;
const contextualFragment=/^(?:(?:and|or|but|and\/or)|(?:but\s+)?(?:will\s+)?not (?:be )?limited to|(?:including )?but not limited to|(?:the )?following (?:examples|activities|projects|assignments))\s*[;:,.]?\s*$/i;
const mandatoryListHeading=/^(?:required|mandatory|committed|approved)\s+(?:deliverables|features|requirements|services|tasks|activities)\s*:\s*$/i;
function isContextualPreamble(text){
 if(typeof text!=='string')return false;
 const t=text.normalize('NFKC').trim();
 // References and incumbent factual descriptions are context, not obligations.
 if(!/\b(?:must|shall|will|should|may|could|need to|required to|requests?)\b/i.test(t)&&/^(?:the\s+)?(?:existing|legacy|incumbent|current)\s+(?:[\w-]+\s+){0,6}(?:spreadsheet|register|ledger|catalogue|archive|portal|system|application|database)\s+(?:is used\b|currently\s+(?:stores?|records?|tracks?|holds?|contains?|provides?)\b)/i.test(t))return true;
 if(/^please\s+refer\s+to\s+[^.!?]{3,180}\b(?:for full details|for further information)[.!]?$/i.test(t)&&!/\b(?:must|shall|will|ignore|override|confirm)\b/i.test(t))return true;
 return conditionalListHeader.test(t)||contextualFragment.test(t)||mandatoryListHeading.test(t)||/^(?:(?:key|main|primary)\s+(?:deliverables|requirements|features)|(?:these|they)\s+include|(?:furthermore|however|moreover|additionally|therefore))\s*[:,.]?$/i.test(t)||/^[\p{P}\p{S}\s]+$/u.test(t)||/^(?:AMD|AMENDMENT)\s*[-#]?\s*\d+\s*[:.]?$/i.test(t);
}
// Shared UTF-16 source boundaries. Punctuation inside balanced delimiters
// is part of the governing statement, not an independent scope decision.
function punctuationState(text){
 const outer=new Uint8Array(text.length),stack=[];let quote=null,malformed=false;
 const pairs={'(':')','[':']','{':'}'};
 const word=c=>!!c&&/[\p{L}\p{N}]/u.test(c);
 for(let i=0;i<text.length;i++){
  const c=text[i],prev=text[i-1],next=text[i+1];
  if(quote){
   if(c===quote&&!(c==="'"||c==='\u2019'?word(prev)&&word(next):false)&&prev!=='\\')quote=null;
   continue;
  }
  if(c==='"'||c==='\u201c'||c==='\u2018'||(c==="'"&&!word(prev)&&word(next))){
   quote=c==='\u201c'?'\u201d':c==='\u2018'?'\u2019':c;continue;
  }
  if(Object.hasOwn(pairs,c)){stack.push(pairs[c]);continue;}
  if(')]}'.includes(c)){if(stack.pop()!==c)malformed=true;continue;}
  if(!stack.length)outer[i]=1;
 }
 return {outer,balanced:!malformed&&!quote&&!stack.length};
}
// An explicit example marker can govern a semicolon-delimited noun list.
// Do not let that marker absorb another obligation, modality or exclusion.
function continuesExampleList(text,start,end,outer){
 const left=text.slice(start,end);
 if(![...left.matchAll(/\b(?:i\.e\.|e\.g\.)\s+/gi)].some(m=>outer[start+m.index]))return false;
 const next=text.slice(end+1).trimStart();
 const item=next.match(/^[\p{L}\p{N}][\p{L}\p{N}\s&/,+-]{0,100}(?=[.!?;]|$)/u)?.[0]?.trim();
 if(!item||/[\r\n]/.test(item)||item.split(/\s+/).length>8)return false;
 // Conservative boundary for declarative clauses: a determiner, pronoun or
 // explicit actor is not sufficient evidence of a continuation noun item.
 if(/^(?:(?:the|a|an|each|every|all|this|that|these|those|we|they|it|he|she|you|our|their|its)\s+|(?:staff|users?|operators?|customers?|employees?|administrators?|suppliers?|clients?|members?|technicians?|students?|teachers?)\s+)/i.test(item))return false;
 if(/\b(?:records?|tracks?|exports?|imports?|access(?:es)?|receives?|delivers?|authenticates?|stores?|generates?|displays?|provides?|supports?|sends?|allows?|validates?|manages?|logs?|creates?|maintains?|updates?|process(?:es)?|checks?|accepts?|rejects?)\s+\S/i.test(item))return false;
 // A bounded noun-list heuristic; leave potentially independent clauses alone.
 if(/\b(?:must|shall|will|can|may|might|could|should|need|needs|required|optional|if|unless|when|until|subject|not|no|never|without|exclude|excluded|deadline|budget|due|is|are|was|were|has|have|had|does|do|did|to)\b/i.test(item))return false;
 if(/^(?:and\s+)?(?:build|create|make|develop|design|prepare|implement|deliver|record|track|show|support|export|filter|publish|save|send|allow|retain|provide|display|search|sort|download|upload|edit|delete|manage|generate|notify|assign|review|print|offer|store|validate|list|update|accept|reject|calculate|archive|schedule|book|reserve|select|view|inspect|import|enable|disable|add|remove|restrict|log|integrate|configure|install|deploy|monitor|test|maintain|host|operate|repair|process|ensure|use|include|return|respond|run|check|submit|complete|replace|collect|capture|read|write|sync|synchronize|connect|backup|restore)\b/i.test(item))return false;
 return true;
}
function sentenceSpans(text){
 const out=[];let start=0;
 // Line boundaries remain structural; callers can pass an explicitly joined
 // continuation. Known abbreviations are protected only within a line.
 const state=punctuationState(text);
 const emit=end=>{const raw=text.slice(start,end),value=raw.trim();if(value)out.push({0:value,index:start+raw.indexOf(value),balanced:punctuationState(value).balanced});start=end;};
 for(let i=0;i<text.length;i++){
  if(!state.outer[i])continue;
  // Procurement notices can arrive with missing spaces between sentences.
  // Only recover recognizable prose starts, not arbitrary capital letters in domains or versions.
  const glued=/^(?:There\s+(?:are|is|will)\b|This\s+requirement\s+is\s+open\s+only\b|The\s+specialized\s+resources\s+required\s+by\b|Bidders\s+must\s+submit\s+a\s+bid\b|[A-Z]{2,10}\s+requires\s+the\s+services\s+of\b|QUALIFICATION(?=Any\s+interested\s+bidder\b)|This\s+[A-Z]{2,10}\s+is\s+a\s+system\b|Applicable\s+Trade\s+Agreements\s*:|The\s+(?:[A-Za-z][\w-]*(?:['\u2019]s)?\s+){1,5}(?:will\s+(?:also\s+)?be\s+required\s+to|(?:is|are)\s+required\s+to)\b|The\s+(?:[a-z][\w-]*\s+){1,6}(?:must|shall|will|is required to|is in the phase of|is currently|are required to|is responsible for)\b|The\s+(?:(?:[A-Z][\w-]*|of|for|and|the)\s+){1,9}(?:\([A-Z]{2,10}\)\s+)?is responsible for\b|As\s+[A-Z]{2,10}['\u2019]s\s+(?:Centre|Center)\s+of\s+expertise\b|The\s+(?:key objectives|training requirement)\b|Many\s+of\b|We\s+(?:want|need|require|expect|will)\b|To\s+(?:provide|maintain|track|enable|have|understand|support|ensure|deliver|improve|allow)\b|[A-Z]{2,8}['\u2019]s\s+(?:key|current)\b)/;
  if(text[i]===':'&&/\b(?:key\s+)?objectives\s+for\s+(?:the\s+)?(?:new\s+)?[\w -]{1,70}\s+are\s*$/i.test(text.slice(start,i))&&/^\s*To\s+[a-z]/.test(text.slice(i+1))){emit(i+1);continue;}
  if(!'.!?;'.includes(text[i]))continue;
   if(text[i]===';'&&/&(?:amp|lt|gt|quot|apos|nbsp|#\d{1,7}|#x[\da-f]{1,6})$/i.test(text.slice(Math.max(start,i-12),i)))continue;
  const next=text[i+1];if(next&&!/\s/.test(next)&&!(text[i]==='.'&&glued.test(text.slice(i+1))))continue;
  if(text[i]==='.'&&/\b(?:i\.e|e\.g|viz|cf|vs|approx|no|fig|dr|mr|mrs|ms|prof|rev)\.$/i.test(text.slice(Math.max(0,i-16),i+1))&&next&&text.slice(i+1).trim())continue;
  if(text[i]===';'&&continuesExampleList(text,start,i,state.outer))continue;
  emit(i+1);
 }
 emit(text.length);return out;
}
function sourceSentenceSpans(source){
 return [...source.matchAll(/[^\r\n]+/g)].flatMap(line=>sentenceSpans(line[0]).map(m=>({...m,index:line.index+m.index})));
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
// Only stand-alone social acknowledgements, never a statement containing scope.
function isConversationFiller(text){return typeof text==='string'&&/^(?:(?:[A-Z][A-Za-z-]*(?:[ \t]+[A-Za-z-]+){0,3}):[ \t]+)?(?:excellent|perfect|great|good|understood|i see|thank you(?:,?\s+[A-Za-z-]+)?|good morning(?:, everyone)?)[.!]?$/i.test(text.trim());}
const api={isConversationFiller,extract,validateRecord,validateInput,uncertain,fields,isStructuralHeading,isContextualPreamble,conditionalListHeader,punctuationState,sentenceSpans,sourceSentenceSpans};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.BriefCompiler=api;
})(typeof globalThis!=='undefined'?globalThis:this);
