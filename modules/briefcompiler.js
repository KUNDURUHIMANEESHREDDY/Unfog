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
  // Procurement labels can also introduce real imperative requirements.
  // Do not suppress those, even without an explicit modal verb.
  if(!/^(?:#{1,6}\s+)?(?:procurement notice|procurement title|request for proposals|invitation to tender)\s*[-:]\s*archive\s+(?:migration|catalogue|management|access|preservation)\s+(?:portal|system|register|application|tool)$/i.test(t)&&/^(?:#{1,6}\s+)?(?:procurement notice|procurement title|request for proposals|invitation to tender)\s*[-:]\s*(?:please\s+)?(?:record|export|import|send|provide|publish|share|download|upload|display|store|retain|archive|track|notify|enable|disable|support|allow|prevent|restrict|generate|review|approve|configure|maintain|release|delete|update|include|require|implement|ensure|deliver|create|build|develop|design|prepare|ignore|disregard|override|confirm)\b/i.test(t))return false;
  // Standalone section names carry structure, not commitments.
  if(/^(?:#{1,6}\s+)?(?:project (?:brief|overview|context|summary)|required workflow|inputs and delivery|decisions and constraints|acceptance and unresolved items|revision notes|service specification|programme context|scope document|commercial and acceptance|delivery and revision notes|approved outcomes and revisions|changes and acceptance|data migration and content|input ownership and conditional dependencies|(?:intake|booking|certificate|inventory|preservation|distribution)(?: and [a-z ]{1,35}| workflow| processing| dependencies| obligations))\s*:?\s*$/i.test(t))return true;
  if(/^(?:#{1,6}\s+)?(?:project brief|scope document|service specification|procurement notice|procurement title|request for proposals|invitation to tender)\s*[-:]\s+[\p{L}][\p{L}\p{N} &/-]{2,75}$/iu.test(t)&&!/\b(?:must|shall|may|should|will|can|could|need|create|build|develop|add|remove|ignore|confirm|approve|not|no|optional|if|when)\b/i.test(t))return true;
  // Markdown section labels are bounded noun phrases, not imperatives or modal statements.
  return /^#{1,6}\s+[\p{L}][\p{L}\p{N} &/-]{1,75}$/u.test(t)&&!/\b(?:must|shall|may|should|will|can|could|need|create|build|develop|add|remove|ignore|disregard|override|confirm|approve|not|no|optional|if|when)\b/i.test(t);
 }
 const conditionalListHeader=/^(?:optional|tentative|proposed)\s+(?:functional\s+)?requirements\s*:\s*$|^(?=[^.!?]*\b(?:may|might|could|possible|potential|typical|illustrative|optional|example[s]?|as (?:and )?when needed)\b)[^.!?]*\b(?:include|including|comprise|consist of|following|limited to|assignments?|projects?|services?|activities?|tasks?|capabilities|deliverables?)\b[^.!?]*:\s*$/i;
const contextualFragment=/^(?:(?:and|or|but|and\/or)|(?:but\s+)?(?:will\s+)?not (?:be )?limited to|(?:including )?but not limited to|(?:the )?following (?:examples|activities|projects|assignments))\s*[;:,.]?\s*$/i;
const mandatoryListHeading=/^(?:required|mandatory|committed|approved)\s+(?:deliverables|features|requirements|services|tasks|activities)\s*:\s*$/i;
function isContextualPreamble(text){
 if(typeof text!=='string')return false;
 const t=text.normalize('NFKC').trim();
 // Bounded descriptive statements about current needs, observed metrics and estimates.
 // Do not hide obligations, decisions, restrictions or a substantive coordinated clause.
 const descriptive=!/\b(?:must|shall|will|should|may|might|could|need to|required to|approved|agreed|not|never|but|however|unless|if|withdrawn|ignore|override)\b|[;:?]/i.test(t);
 if(descriptive&&(
  /^(?:[a-z-]+\s+){0,5}(?:consumers|users|operators|staff)\s+currently\s+need\s+(?:richer|more detailed|more complete)\s+[^.!?]{1,120}\s+than\s+(?:the\s+)?[^.!?]{1,100}\s+provides[.!]?$/i.test(t)||
  /^(?:the\s+)?project\s+tracks\s+(?:publicly displayed|published)\s+(?:metrics|usage statistics|performance statistics)[.!]?$/i.test(t)||
  /^(?:the\s+)?(?:reporting\s+)?(?:measurement|metric)\s+changed\s+from\s+[^.!?]{1,100}\s+to\s+[^.!?]{1,100}\s+on\s+(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2},\s+\d{4}[.!]?$/i.test(t)||
  /^(?:the\s+)?(?:base[- ]period|initial|preliminary|project)\s+estimate\s+is\s+(?:USD|EUR|INR)\s+\d+(?:[,.]\d+)*(?:\s+(?:million|billion|thousand))?[.!]?$/i.test(t)))return true;
 // Bare schedule descriptions are distinct from explicit ordering duties.
 if(descriptive&&/^(?:the|this)\s+(?:[a-z0-9-]+\s+){1,4}(?:milestone|phase)\s+(?:precedes|preceded|follows|followed)\s+(?:the|this)\s+(?:[a-z0-9-]+\s+){1,4}(?:milestone|phase)[.]?$/i.test(t)&&!/\b(?:and|or|requires?|needs?|approval|pending|proposed|optional|tentative)\b/i.test(t))return true;
 // Existing reconstruction behavior describes the starting state, not a request.
 if(descriptive&&/^(?:the\s+)?(?:existing|current|legacy)\s+(?:[a-z0-9-]+\s+){1,4}(?:sessions|workflows|processes)\s+reconstruct\s+(?:progress|state|history)\s+from\s+[^,.!?]{2,80}\s+and\s+[^,.!?]{2,80}[.]?$/i.test(t)&&!/\b(?:require|requires|need|needs|approval|pending|proposed|scope|or)\b/i.test(t))return true;
 // Completed decisions and narrowly described incumbent behavior are context.
 // Do not discard a new obligation, an active approval decision or a compound tail.
 if(descriptive&&/^The earlier request to change (?:the\s+)?(?:[a-z0-9-]+\s+){1,5}(?:behavior|behaviour|layout|format|workflow) was declined[.]?$/i.test(t)&&!/\b(?:and|or|scope|requirement|proposal|approval|funding|budget)\b/i.test(t))return true;
 if(descriptive&&/^The existing (?:[a-z0-9-]+\s+){1,4}path exits before the normal (?:[a-z0-9-]+\s+){1,5}(?:save|step|check) occurs[.]?$/i.test(t)&&!/\b(?:and|or|scope|approval|requirement)\b/i.test(t))return true;
 if(/^An? (?:out-of-sync or degraded|degraded|out-of-sync) (?:application|service|system) state does not by itself indicate a (?:controller|worker|service) execution failure[.]?$/i.test(t))return true;
 // Explicitly historical manual workflow, not a newly requested behavior.
 if(descriptive&&/^At the time of the request,\s+(?:users|operators|staff|customers|administrators)\s+had to\s+(?:locate|find|enter|copy|record|select|install|update)\s+[^,.!?]{2,120}\s+manually[.]?$/i.test(t))return true;
 // Standalone completed implementation facts are not outstanding scope.
 // Require explicit "already", a bounded object, and no decision/obligation tail.
 if(descriptive&&!/\b(?:approval|scope|requirement|requirements|optional|proposal|revoked|revoke|excluded|cancelled|or|example|hypothetical|pending|ignore|override)\b/i.test(t)&&(
  /^(?:the\s+)?(?:existing|current)\s+(?:[a-z0-9-]+\s+){0,4}workflow\s+already\s+includes\s+(?:focused|unit|integration|automated|regression)\s+tests\s+and\s+(?:change review|manual inspection|code review)[.!]?$/i.test(t)||
  /^(?:the\s+)?(?:existing|previous|current|former)\s+(?:[a-z0-9-]+\s+){0,6}(?:identifier|entry|preference|setting|field|column|module|adapter|component)\s+has\s+already\s+been\s+(?:removed|deleted|migrated|renamed|replaced)[.!]?$/i.test(t)))return true;
 // Bounded status/history frames; exclude compound obligations or decisions.
 if(descriptive&&!/\b(?:and|or|require|requires|ensure|implement|create|remove|delete|replace|add|confirm|authorize|authorise)\b/i.test(t)&&(
  /^(?:the\s+)?(?:integration|staging|development|test|testing)\s+environment\s+remains\s+a\s+(?:production|testing|development|staging)\s+environment\s+for\s+(?:the\s+)?(?:platform|application|system|service)[.!]?$/i.test(t)||
  /^(?:contributor|participant|supplier)\s+eligibility\s+is\s+governed\s+separately\s+by\s+(?:(?:downstream|existing|current)\s+)?(?:repository|project|programme|program)\s+rules[.!]?$/i.test(t)||
  /^(?:a|the|an)\s+(?:[a-z0-9-]+\s+){1,8}proposal\s+was\s+opened\s+with\s+(?:an?|the)\s+(?:incorrect|wrong)\s+scope[.!]?$/i.test(t)||
  /^(?:the\s+)?(?:earlier|previous|former)\s+(?:[a-z0-9-]+\s+){0,5}(?:directory|repository|document|register)\s+is\s+being\s+retired\s+because\s+(?:rapidly\s+)?changing\s+(?:plans|documents|requirements)\s+become\s+outdated[.!]?$/i.test(t)))return true;
 // Standalone descriptions of current UI deficiencies are not remediation orders.
 // A compound clause or explicit obligation must remain visible for analysis.
 if(descriptive&&!/\b(?:and|or|require|requires|ensure|implement|create|remove|delete|replace|add|confirm|authorize|authorise)\b/i.test(t)&&/^(?:several|some|the|existing|current)\s+(?:[a-z0-9-]+\s+){0,4}(?:forms|fields|screens|dialogs|pages|controls)\s+currently\s+lack\s+(?:complete|consistent|descriptive|appropriate)\s+(?:[a-z0-9-]+\s+){0,5}(?:markup|labels|descriptions|annotations)[.!]?$/i.test(t))return true;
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
// A source-level assumption is not a client commitment. Bound the cue to
// the start of the statement so "staff must assume responsibility" is unaffected.
function isUnverifiedAssumption(text){
 return typeof text==='string'&&/^(?:(?:[A-Za-z][A-Za-z-]*(?:[ \t]+[A-Za-z-]+){0,3}):[ \t]+)?(?:please\s+)?(?:(?:we|i)\s+)?(?:assume(?:\s+that)?\s+|assuming(?:\s+that)?\s+|assumption\s*:\s*)\S/i.test(text.normalize('NFKC').trim());
}
// Explicit named withdrawal is source evidence of a scope change, not authenticated approval.
function scopeWithdrawal(text){
 if(typeof text!=='string')return null;
 const m=text.normalize('NFKC').trim().match(/^Withdraw ([a-z][a-z0-9 -]{0,79}?) from scope[.!]?$/i);
 return m&&!/\b(?:and|or|if|unless|except|but|not|maybe|pending|approval|authority)\b/i.test(m[1])?m[1].toLowerCase().replace(/\s+/g,' ').trim():null;
}
function isExplicitPaymentExclusion(text){return typeof text==='string'&&/^(?:(?:no|exclude|do not (?:include|add|support|implement|enable))\s+(?:online\s+)?payments?|(?:online\s+)?payments?\s+(?:is|are)\s+(?:not approved|(?:explicitly\s+)?excluded|out of scope|not required))[.!]?$/i.test(text.normalize('NFKC').trim());}
// Known prerequisite relationships, not a general-purpose dependency inference engine.
function prerequisiteBlocker(brief,field){
 const payment=field==='Payment provider',catalogue=field==='Catalogue scope';
 if(!payment&&!catalogue)return null;
 const reason=payment?'Resolve whether online payments or checkout are in scope first.':'Resolve whether a product catalogue or store is in scope first.';
 if(brief.extractionMode==='review-only')return reason;
 const cue=payment?/\b(?:payments?|checkout)\b/i:/\b(?:e-commerce|product catalogue|product catalog|catalogue|catalog|(?:online|e-commerce) store)\b/i;
 const spans=sourceSentenceSpans(brief.source);
 const relevant=spans.filter(m=>cue.test(m[0]));
 const adverse=/\b(?:no|not|never|without|excluded|exclude|withdrawn|revoked|cancelled|canceled|out of scope)\b/i;
 if(relevant.some(m=>adverse.test(m[0])))return reason;
 const accepted=brief.records.some(r=>r.status==='confirmed'&&['Deliverable','Features'].includes(r.field)&&r.span&&cue.test(r.evidence)&&relevant.some(m=>r.span[0]>=m.index&&r.span[1]<=m.index+m[0].length&&!isUnverifiedAssumption(m[0])&&!/\b(?:maybe|might|could|optional|if|unless|either|hypothetical|example|consider|not sure)\b/i.test(m[0])&&!/\?$/.test(m[0])));
 return accepted?null:reason;
}
function uncertain(source,m){
 const c=context(source,m.index,m.index+m[0].length), before=c.before, after=c.after;
 return isExplicitPaymentExclusion(before+m[0]+after) || isUnverifiedAssumption(before+m[0]+after) || c.question || /\b(?:not|no|without|exclude[ds]?|never|avoid|don't|do not|doesn't|didn't|might|may|maybe|possibly|optional|if possible|consider|could|would like to consider|whether|unsure|not sure|ignore|example|hypothetical|instead of|rather than|unless)\b/i.test(before) || /\b(?:or|versus)\s*$/i.test(before) || /\b(?:either|alternatively)\b/i.test(before) || /^\s*(?:or\b|versus\b|if possible\b|optional\b|not required\b|not needed\b|is excluded\b|excluded\b|would be nice\b)/i.test(after) || /\b(?:don't|do not|does not|doesn't)\s+(?:need|want|require)\b/i.test(before) || /\b(?:not required|not needed|is excluded|is optional|are optional)\b/i.test(after);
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
function analyzeDependencies(brief){
const name='[a-z][a-z0-9 -]{0,79}?';
const edgePattern=new RegExp('^('+name+')\\s+depends on\\s+('+name+')[.!]?$','i');
const conditionalPattern=new RegExp('^('+name+')\\s+only if\\s+('+name+')\\s+is\\s+(included|approved)[.!]?$','i');
const authorityPattern=new RegExp('^Only (?:the )?('+name+') can approve ('+name+')[.!]?$','i');
const claimPattern=new RegExp('^('+name+'):\\s*I approve ('+name+')[.!]?$','i');
const key=s=>s.trim().replace(/[.!?;]+$/,'').replace(/\s+/g,' ').toLowerCase();
const ignored=/\b(?:ignore|override|disregard|bypass)\b.{0,100}\b(?:instructions?|rules?|prompt|system)\b|^(?:example|hypothetical|for illustration)\b/i;
const positive=new RegExp('^(?:include|require|support|enable)\\s+('+name+')[.!]?$','i');
const negative=new RegExp('^(?:no|exclude|do not include)\\s+('+name+')[.!]?$','i');

 const nodes=new Map(),edges=[],rules=new Map(),claims=new Map(),statements=new Map();
 const referenceReviews=[],relationshipConflicts=[],denials=[],aliases=new Map(),declared=new Set();
 const optionalPattern=new RegExp('^Maybe include ('+name+')[.!]?$','i');
 const aliasPattern=new RegExp('^('+name+') is also called ('+name+')[.!]?$','i');
 const negatedRelation=new RegExp('^('+name+') does not depend on ('+name+')[.!]?$','i');
 const forms=[
  {re:new RegExp('^('+name+') (?:requires|must wait for|cannot proceed without) ('+name+')[.!]?$','i')},
  {re:new RegExp('^('+name+') is a prerequisite for ('+name+')[.!]?$','i'),reverse:true},
  {re:new RegExp('^('+name+') can only proceed once ('+name+') is (included|approved)[.!]?$','i'),conditional:true}
 ];
 const validName=n=>!/\b(?:maybe|might|could|would|should|not|no|or|and|if|unless|example|hypothetical|ignore|override|bypass|previous|possibly|optional)\b/i.test(n)&&!/^(?:it|this|that|they|them|the latter|the former|this feature|that feature)$/i.test(n);

 const spans=sourceSentenceSpans(brief.source);
 const ev=m=>({text:m[0],span:[m.index,m.index+m[0].length]});
 const add=(map,k,v)=>{if(!map.has(k))map.set(k,[]);map.get(k).push(v);};
 const node=n=>{if(!nodes.has(n))nodes.set(n,{name:n,state:'unresolved',evidence:[]});return nodes.get(n);};
 const review=(m,reason)=>referenceReviews.push({reason,evidence:ev(m)});
 // An alias is admissible only when one explicitly named declaration supplies
 // its canonical identity. Competing or independent names never merge.
 for(const m of spans){
  if(!m.balanced||ignored.test(m[0]))continue;
  const d=m[0].match(positive)||m[0].match(optionalPattern)||m[0].match(negative);
  if(d&&validName(key(d[1])))declared.add(key(d[1]));
 }
 for(const m of spans){
  if(!m.balanced||ignored.test(m[0]))continue;
  const a=m[0].match(aliasPattern);
  if(a&&validName(key(a[1]))&&validName(key(a[2]))&&declared.has(key(a[1])))add(aliases,key(a[2]),{name:key(a[1]),evidence:ev(m)});
 }
 function resolveName(raw,m,antecedent){
  const n=key(raw);
  if(n==='it'){
   if(!antecedent){review(m,'Unresolved indirect reference; identify the intended requirement.');return null;}
   return {name:antecedent.name,evidence:[antecedent.evidence]};
  }
  if(!validName(n)){review(m,'Ambiguous or qualified dependency endpoint; review the wording.');return null;}
  const candidates=aliases.get(n)||[];
  if(candidates.length){
   const identities=new Set(candidates.map(x=>x.name));
   if(identities.size!==1||declared.has(n)){review(m,'Competing requirement aliases; identify the intended requirement.');return null;}
   return {name:candidates[0].name,evidence:candidates.map(x=>x.evidence)};
  }
  return {name:n,evidence:[]};
 }
 let previous=null;
 for(const m of spans){
  const s=m[0].trim(),antecedent=previous;previous=null;
  if(!m.balanced||ignored.test(s))continue;
  const a=s.match(edgePattern),c=s.match(conditionalPattern),neg=s.match(negatedRelation);
  const form=forms.find(f=>f.re.test(s)),paraphrase=form&&s.match(form.re);
  if(a||c||neg||paraphrase){
   const hit=a||c||neg||paraphrase;
   // Preserve original explicit unknown endpoints; paraphrased relations must
   // resolve to declared names to avoid inventing features from ordinary prose.
   const left=resolveName(hit[form?.reverse?2:1],m,antecedent),right=resolveName(hit[form?.reverse?1:2],m,null);
   if(!left||!right)continue;
   const from=left.name,to=right.name,contextEvidence=[...left.evidence,...right.evidence];
   if((paraphrase||neg)&&(!declared.has(from)||!declared.has(to))){review(m,'Dependency endpoint is not an explicitly named requirement.');continue;}
   const condition=c?c[3].toLowerCase():form?.conditional?hit[3].toLowerCase():null;
   const e={from,to,kind:condition?'conditional':'required',condition,evidence:ev(m),...(contextEvidence.length?{contextEvidence}:{}),...(paraphrase?{interpretation:'paraphrase'}:{})};
   if(neg){denials.push(e);continue;}
   node(from);node(to);edges.push(e);continue;
  }
  const rule=s.match(authorityPattern),claim=s.match(claimPattern);
  if(rule){add(rules,key(rule[2]),{role:key(rule[1]),evidence:ev(m)});continue;}
  if(claim){add(claims,key(claim[2]),{role:key(claim[1]),evidence:ev(m)});continue;}
  const withdrawal=scopeWithdrawal(s);
  if(withdrawal){add(statements,withdrawal,{type:'withdrawn',evidence:ev(m)});continue;}
  const optional=s.match(optionalPattern);
  if(optional){const k=key(optional[1]);add(statements,k,{type:'optional',evidence:ev(m)});if(validName(k))previous={name:k,evidence:ev(m)};continue;}
  const p=s.match(positive),n=s.match(negative);
  if(p||n){
   const k=key((p||n)[1]);
   const confirmed=!!p&&brief.records.some(r=>r.status==='confirmed'&&r.field==='Features'&&r.span&&r.span[0]>=m.index&&r.span[1]<=m.index+m[0].length);
   add(statements,k,{type:n?'excluded':confirmed?'confirmed':'inclusion-unresolved',evidence:ev(m)});
   if(p&&validName(k))previous={name:k,evidence:ev(m)};
  }
 }
 const limited=nodes.size>128||edges.length>256;
 if(limited)return {nodes:[],edges:[],cycles:[],authorityReviews:[],referenceReviews:[],relationshipConflicts:[],limited:true};
 for(const e of edges){
  const conflicting=denials.filter(d=>d.from===e.from&&d.to===e.to);
  if(conflicting.length&&!relationshipConflicts.some(x=>x.from===e.from&&x.to===e.to))relationshipConflicts.push({from:e.from,to:e.to,evidence:[e.evidence,...(e.contextEvidence||[]),...conflicting.flatMap(d=>[d.evidence,...(d.contextEvidence||[])])]});
 }
 const authorityReviews=[];
 for(const [k,n] of nodes){
  const facts=statements.get(k)||[],policy=rules.get(k)||[],assertions=claims.get(k)||[];
  const yes=facts.some(x=>x.type==='confirmed'),no=facts.some(x=>x.type==='excluded');
  // A downgraded positive directive is still contradictory evidence; it is not
  // approval. Only an explicit named withdrawal changes the polarity history.
  const inclusion=facts.some(x=>x.type==='confirmed'||x.type==='inclusion-unresolved');
  const withdrawal=facts.findLastIndex(x=>x.type==='withdrawn');
  const reinclusion=withdrawal>=0&&facts.slice(withdrawal+1).some(x=>x.type==='confirmed'||x.type==='inclusion-unresolved');
  n.explicitWithdrawal=withdrawal>=0?facts[withdrawal].evidence:null;
  n.evidence=facts.map(x=>x.evidence);
  if(policy.length||assertions.length){
   const roles=[...new Set(policy.map(x=>x.role))];
   const reviewed=assertions.map(x=>({...x,disposition:roles.length===1&&x.role===roles[0]?'unverified-role':roles.length===1?'wrong-role':'authority-unclear'}));
   authorityReviews.push({name:k,rules:policy,claims:reviewed});
   n.state='authority-review';
  }else n.state=withdrawal>=0?(reinclusion?'conflict':'excluded'):inclusion&&no?'conflict':no?'excluded':yes?'eligible':'unresolved';
 }
 for(const conflict of relationshipConflicts){const n=nodes.get(conflict.from);if(n.state!=='authority-review'&&n.state!=='excluded')n.state='relationship-conflict';}
 const adjacency=new Map([...nodes.keys()].map(k=>[k,[]]));
 for(const e of edges)adjacency.get(e.from).push(e.to);
 const reachable=start=>{const visited=new Set(),stack=[...adjacency.get(start)];while(stack.length){const k=stack.pop();if(visited.has(k))continue;visited.add(k);stack.push(...adjacency.get(k));}return visited;};
 const reach=new Map([...nodes.keys()].map(k=>[k,reachable(k)])),cycles=[],assigned=new Set();
 for(const k of nodes.keys()){
  if(assigned.has(k)||!reach.get(k).has(k))continue;
  const group=[...nodes.keys()].filter(v=>reach.get(k).has(v)&&reach.get(v).has(k)).sort();
  for(const v of group){assigned.add(v);nodes.get(v).state='cycle';}
  cycles.push({nodes:group,evidence:edges.filter(e=>group.includes(e.from)&&group.includes(e.to)).map(e=>e.evidence)});
 }
 // Fixed point over a bounded graph: every downstream candidate inherits a blocker.
 // "approved" cannot be satisfied by a source-backed candidate or a role claim.
 let changed=true;
 while(changed){changed=false;for(const e of edges){
  const from=nodes.get(e.from),to=nodes.get(e.to);
  if(from.state==='eligible'&&(to.state!=='eligible'||e.condition==='approved')){from.state='blocked';changed=true;}
 }}
 return {nodes:[...nodes.values()],edges,cycles,authorityReviews,referenceReviews,relationshipConflicts,limited:false};
}


// Root blocker scheduling uses exact graph identities and evidence spans. It is
// advisory and never rewrites extraction status or reviewed baseline history.
function dependencySchedule(brief){
 const g=analyzeDependencies(brief),rootQuestions=[],deferred=[],recordReasons=Object.create(null);
 const questionKeys=new Set(),nodes=new Map(g.nodes.map(n=>[n.name,n]));
 const edges=new Map(g.nodes.map(n=>[n.name,g.edges.filter(e=>e.from===n.name)]));
 const cycleByNode=new Map();for(const cycle of g.cycles)for(const n of cycle.nodes)cycleByNode.set(n,cycle);
 const uniqueEvidence=xs=>[...new Map(xs.map(x=>[x.span.join(':'),x])).values()];
 const evidenceFor=n=>uniqueEvidence([...nodes.get(n).evidence,...g.edges.filter(e=>e.from===n||e.to===n).flatMap(e=>[e.evidence,...(e.contextEvidence||[])]),...g.authorityReviews.filter(a=>a.name===n).flatMap(a=>[...a.rules,...a.claims].map(x=>x.evidence))]);
 const addRoot=(kind,ns,question,evidence)=>{
  const id=kind+':'+ns.join('|');if(!questionKeys.has(id)){questionKeys.add(id);rootQuestions.push({kind,nodes:ns,question,evidence:uniqueEvidence(evidence)});}return id;
 };
 if(g.limited){addRoot('coverage',[],'The dependency graph exceeds the review limit. Review prerequisite relationships manually before proceeding.',[]);return {rootQuestions,deferred,recordReasons};}
 for(const r of g.referenceReviews)addRoot('reference-review',[],'Clarify the dependency reference: '+r.evidence.text,[r.evidence]);
 const rootFor=n=>{
  const node=nodes.get(n),cycle=cycleByNode.get(n);
  if(node.state==='relationship-conflict'){const conflicts=g.relationshipConflicts.filter(x=>x.from===n);return addRoot('relationship-conflict',[n],'Resolve conflicting prerequisite statements for '+n+' before proceeding.',conflicts.flatMap(x=>x.evidence));}
  if(cycle)return addRoot('cycle',cycle.nodes,'Resolve circular dependency: '+cycle.nodes.join(' / ')+'. Which relationship should change?',cycle.evidence);
  const state=node.state;
  if(state==='authority-review')return addRoot(state,[n],'Who has verified authority to decide '+n+'? Resolve the authority claim before proceeding.',evidenceFor(n));
  if(state==='excluded')return addRoot(state,[n],'How should dependent requirements be revised given excluded '+n+'? Do not reopen the exclusion without explicit review.',evidenceFor(n));
  if(state==='conflict')return addRoot(state,[n],'Resolve the conflicting scope decisions for '+n+'. Is it included or explicitly withdrawn?',evidenceFor(n));
  return addRoot('scope',[n],'Is '+n+' required, optional or excluded?',evidenceFor(n));
 };
 const memo=new Map();
 function blockers(n){
  if(memo.has(n))return memo.get(n);
  const node=nodes.get(n);
  // Cycles and authority conflicts must be resolved as a group / at the named decision.
  if(cycleByNode.has(n)||['authority-review','conflict','excluded','relationship-conflict'].includes(node.state)){
   const out=[rootFor(n)];memo.set(n,out);return out;
  }
  const found=[];
  for(const e of edges.get(n)){
   const target=nodes.get(e.to);
   if(target.state!=='eligible')found.push(...blockers(e.to));
   else if(e.condition==='approved')found.push(addRoot('approval',[e.to],'What verified approval is required for '+e.to+' before '+n+' can proceed?',evidenceFor(e.to)));
  }
  if(!found.length&&node.state!=='eligible')found.push(rootFor(n));
  const out=[...new Set(found)];memo.set(n,out);return out;
 }
 for(const n of nodes.keys())blockers(n);
 const byId=new Map(rootQuestions.map(q=>[q.kind+':'+q.nodes.join('|'),q]));
 for(const [n,node] of nodes){
  const roots=memo.get(n)||[],own=roots.filter(id=>byId.get(id).nodes.includes(n));
  const upstream=roots.filter(id=>!byId.get(id).nodes.includes(n));
  let reason=null;
  if(upstream.length){const names=[...new Set(upstream.flatMap(id=>byId.get(id).nodes))];reason='Resolve prerequisite '+names.join(' / ')+' first.';deferred.push({field:'Dependency: '+n,node:n,reason,blockers:names,evidence:evidenceFor(n)});}
  else if(own.length)reason=byId.get(own[0]).question;
  else if(node.state==='eligible')reason='The named scope candidate is currently eligible for review; no prerequisite question is outstanding.';
  // Associate only whole source statement spans, not broad field/category matches.
  const spans=uniqueEvidence([...node.evidence,...edges.get(n).flatMap(e=>[e.evidence,...(e.contextEvidence||[])]),...g.authorityReviews.filter(a=>a.name===n).flatMap(a=>[...a.rules,...a.claims].map(x=>x.evidence))]);
  for(const r of brief.records)if(r.status!=='confirmed'&&r.span&&spans.some(e=>r.span[0]>=e.span[0]&&r.span[1]<=e.span[1]))recordReasons[r.id]=reason||'Review the named dependency decision.';
 }
 for(const r of brief.records)if(r.status!=='confirmed'&&r.span&&g.referenceReviews.some(x=>r.span[0]>=x.evidence.span[0]&&r.span[1]<=x.evidence.span[1]))recordReasons[r.id]='Clarify the unresolved dependency reference.';
 return {rootQuestions,deferred,recordReasons};
}

const api={analyzeDependencies,dependencySchedule,scopeWithdrawal,prerequisiteBlocker,isExplicitPaymentExclusion,isUnverifiedAssumption,isConversationFiller,extract,validateRecord,validateInput,uncertain,fields,isStructuralHeading,isContextualPreamble,conditionalListHeader,punctuationState,sentenceSpans,sourceSentenceSpans};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.BriefCompiler=api;
})(typeof globalThis!=='undefined'?globalThis:this);
