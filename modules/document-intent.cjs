'use strict';
// Source-local intent frames. These are conservative English grammar recognizers,
// not approvals or a replacement for the model on unrecognized statements.
const productNoun=/\b(?:system|solution|platform|application|app|portal|register|catalogue|tracker|ledger|journal|archive|dashboard|website|workbench|service|software|tool|calendar|roster|repository)\b/i;
const alternative=/\b(?:or|either|neither|instead of)\b/i;
const tentative=/\b(?:maybe|perhaps|might|could|optional|hypothetical|example|subject to|pending|if approved|not approved|withdrawn|not required)\b/i;
const productActor='(?:system|solution|application|app|portal|platform|software|service|dashboard|website|register|tracker|ledger|catalogue|archive|workbench|tool)';
const people='(?:staff|users?|members?|operators?|technicians?|volunteers?|administrators?|reviewers?|archivists?|curators?|coordinators?|managers?|supervisors?|editors?|learners?|researchers?|surveyors?|gardeners?|teachers?|students?|customers?|employees?|drivers?|mechanics?|applicants?|participants?|librarians?|inspectors?|contractors?|suppliers?|providers?)';
const role='(?:[a-z-]+\\s+){0,3}'+people;
const action='(?:record|track|show|support|export|filter|publish|implement|save|send|allow|retain|preserve|provide|display|search|sort|download|upload|create|edit|delete|manage|generate|notify|assign|review|print|store|validate|list|update|accept|reject|calculate|archive|schedule|book|reserve|select|view|inspect|import|enable|disable|add|remove|restrict|log|prevent|capture|document|associate|check|configure|maintain|release|restore|approve|change|block)';
const mandatory=new RegExp('^(?:the\\s+)?(?:'+productActor+'|'+role+')\\s+(?:must|shall)\\s+'+action+'\\s+[^.!?]+[.!]?$', 'i');
const permission=new RegExp('^(?:only\\s+(?:the\\s+)?'+role+'\\s+may\\s+'+action+'\\s+[^.!?]+|(?:the\\s+|other\\s+)?'+role+'\\s+may\\s+'+action+'\\s+their own\\s+[^.!?]+)[.!]?$', 'i');
const condition=/^(?:if|when)\s+([^,;.!?]{2,150}),\s*(.+)$/i;
const runtimeCondition=/\b(?:validation|upload|export|import|booking|appointment|reservation|loan|order|request|record|batch|quantity|instrument|item|task|slot|payment)\b/i;
const scopeDecision=/\b(?:funding|budget|scope|proposal|grant|project approval|sponsor approval|committee approval)\b/i;
const frame=(text,field,start=0)=>({text,field,start});
// Recognize a bounded procurement request, not an award, qualification,
 // speculative purchase or invitation to bid. Preserve the complete object.
function requestedService(t){
 if(/\b(?:may|might|could|if|unless|subject to|pending|proposed|optional|not|or|on demand|as needed|as and when|required under each task authorization)\b/i.test(t))return false;
 const service=/\b(?:professional (?:consulting )?services|consulting services|professional services of|software (?:tools?|system|solution|platform)|integrated [^.!?]{1,100}\bsoftware\b)/i;
 if(!service.test(t))return false;
 return /^(?:(?:summary:\s*)?[^.!?]{1,200}\s+(?:is seeking|has a requirement for)\s+|this request for proposal\s*\(RFP\)\s+is being issued for\s+[^.!?]{1,150}\s+to require\s+|this requirement is for the provision of\s+)/i.test(t);
}
function tentativeService(t){
 return /\b(?:may|might|could)\s+(?:be\s+)?(?:seeking|seek|require|request|procure)\b[^.!?]{0,250}\b(?:services|software|system|solution)\b/i.test(t);
}
// Explicit standalone continuity is an operating constraint, not new functionality.
function operationalContinuity(t){
 return /^(?:the\s+)?(?:existing\s+|current\s+)?(?:[a-z-]+\s+){0,4}(?:desk|counter|registry|register|service|portal|system|facility|clinic|library|workshop)\s+(?:must|shall)\s+(?:remain|stay)\s+(?:open|available|operational|online|in service)\s+(?:during|throughout)\s+(?:the\s+)?(?:[a-z-]+\s+){0,3}(?:migration|transition|deployment|handover|data transfer|upgrade|maintenance)[.!]?$/i.test(t)&&!/\b(?:optional|proposed|hypothetical|example|maybe|might|could|whether|pending|subject to|unless|if|not|never|or|and|withdrawn|funding|budget|approval|scope|proposal)\b/i.test(t);
}
function explicitIntent(t,{structured=false,required=false,preceding=''}={}){
 if(tentativeService(t))return [frame(t,'Unclear')];
 // A requested purchase is distinct from an optional extension of its contract.
 const purchase=t.match(/^([^.!?]{1,150}\s+would like to purchase\s+[^.!?]{1,120}\b(?:software|system|platform|solution))(\s+with\s+[^.!?]{1,100}\boptions? for renewal[.!]?)$/i);
 if(purchase&&/\b(?:RFP|bid submission|bid closing|closing time|non-responsive)\b/i.test(preceding)&&!tentative.test(purchase[1])&&!/\b(?:if|unless|subject to|or|may|not)\b/i.test(purchase[1])){
  return [frame(purchase[1],'Deliverable'),frame(purchase[2].trim(),'Unclear',purchase[1].length+purchase[2].indexOf(purchase[2].trim()))];
 }
 const procurementDatabase=/^By means of the RFP,\s+[^.!?]{1,180}\s+is seeking proposals from bidders for the requirement\s*\([^.!?]{1,180}\b(?:database|system|software|platform|portal|application)\s*\)\s*\.$/i;
 if(procurementDatabase.test(t)&&!tentative.test(t))return [frame(t,'Deliverable')];
 const serviceRequest=requestedService(t)||/^(?:In order to support the fulfillment of services,\s+[^.!?]{1,100}\s+has a requirement to engage the services of\s+|As\s+[A-Z]{2,10}['\u2019]s\s+(?:Centre|Center) of expertise in[^.!?]{1,240},\s+[A-Z]{2,10}\s+requires the services of\s+)(?:a\s+)?qualified contractor\b[^.!?]+[.!]?$/i.test(t)&&!tentative.test(t)&&!/\b(?:may|might|could|if|unless|subject to|or|not)\b/i.test(t);
 if(serviceRequest){
  const option=t.match(/^(.+?)\s+((?:with|plus)\s+(?:an\s+)?(?:additional\s+)?[^.!?]{1,120}\boption periods?[.!]?)$/i);
  if(option)return [frame(option[1],'Deliverable'),frame(option[2],'Unclear',t.indexOf(option[2],option[1].length))];
  return [frame(t,'Deliverable')];
 }
 if(/^(?:The\s+(?:[\w-]+\s+){1,8}(?:\([A-Z]{2,10}\)\s+)?is responsible for the overall management\b|It is also the main developer of\b)/i.test(t)&&!/\b(?:must|shall|will|required to)\b/i.test(t))return [frame(t,'Unclear')];


 if(tentative.test(t))return null;
 // Current operations, policy background and uncommitted contract extensions
 // are not implementation obligations. Keep them reviewable, never confirmed.
 if(/^(?:one of the key priorities of\b[^.!?]*\bis to\b|(?:the\s+)?[^.!?]{1,100}\b(?:has been in operation since|is used by)\b|it is intended to result in the award of\b)/i.test(t)&&!/\b(?:must|shall|will provide|required to)\b/i.test(t))return [frame(t,'Unclear')];
 if(/^Assistance is required to\s+(?:develop|support|maintain|configure|implement|review)\s+[^.!?]+[.!]?$/i.test(t)&&!alternative.test(t)&&!scopeDecision.test(t))return [frame(t,'Features')];
 if(/^This will involve supporting\b[^.!?]+[.!]?$/i.test(t)&&!alternative.test(t)&&/\b(?:Assistance is required to|are required of the resources)\b/i.test(preceding))return [frame(t,'Features')];
 const namedSearch=t.match(/\b(?:our|the)\s+search for\s+(?:a|an)\s+((?:cutting-edge|modern|robust|innovative)\s+)((?:[A-Za-z][\w-]*\s+){1,10}(?:System|Solution|Platform|Application|Software)(?:\s+\([A-Z][A-Z0-9-]{1,12}\)(?:\s+Solution)?)?)(?=[.!]?$|\s+(?:to|for|that)\b)/i);
 if(namedSearch&&/\b(?:invite|invites|inviting)\s+(?:potential\s+)?bidders\b/i.test(t)&&!alternative.test(t)&&!scopeDecision.test(t)){
  const at=namedSearch.index+namedSearch[0].indexOf(namedSearch[1]);
  return [frame(namedSearch[1].trim(),'Unclear',at),frame(namedSearch[2],'Deliverable',at+namedSearch[1].length)];
 }
 // Procurement commitments precede atomic splitting, so coordinated verbs and
 // nouns keep the object of the acquisition or requested service package.
 if(!alternative.test(t)){
  const solicitation=t.match(/^This bid solicitation is being issued to satisfy the requirement of [^.!?]{1,250}?\s+for\s+(.+)$/i);
  if(solicitation&&productNoun.test(solicitation[1])||solicitation&&/\bservices\b/i.test(solicitation[1]))return [frame(t,'Deliverable')];
  if(/^(?:the\s+)?objective is to (?:acquire|procure|obtain)(?:\s+and\s+implement)?\s+(?:a|an|the)\s+/i.test(t)&&productNoun.test(t))return [frame(t,'Deliverable')];
  if(/^(?:[A-Z]{2,12}\s+)?Contract for (?:a|an|the)\s+Level\s+\d+\s+[^.!?]+[.!]?$/i.test(t))return [frame(t,'Deliverable')];
  if(/^(?:analysis|design|development|maintenance|testing|implementation|support)(?:,\s*(?:analysis|design|development|maintenance|testing|implementation|support))*(?:\s+and\s+(?:analysis|design|development|maintenance|testing|implementation|support))\s+of\s+[\s\S]+?\b(?:are|is)\s+required\b/i.test(t))return [frame(t,'Features')];
 }
 // Separate a named requested product from adjectival expectations.
 const sought=t.match(/\bseeks\s+(?:a|an)\s+((?:(?:robust|adaptable|secure|efficient|modern|comprehensive|innovative|scalable|flexible|reliable|cutting-edge)\s*(?:,\s*|\s+and\s+|\s+))+)((?:[A-Za-z][\w-]*\s+){0,8}(?:System|Solution|Portal|Platform|Application|Software))(?=\s+(?:to|for|that)\b|[.!]?$)/i);
 if(sought&&!alternative.test(t)){
  const at=sought.index+sought[0].indexOf(sought[1]),q=sought[1].trim();
  const core=sought[2].trim(),start=at+sought[1].length;
  return [frame(q,'Unclear',at),frame(core,'Deliverable',start)];
 }
 if(/\b(?:pleased to invite potential bidders|eager to find a partner|must be flexible enough to adapt to (?:our|the) evolving needs|unparalleled scalability)\b/i.test(t)&&!/\d/.test(t))return [frame(t,'Unclear')];
 // A parenthetical implementation preference does not cancel its governed core.
 const preference=t.match(/^(.+?)\s*-\s*(\([\s\S]*?\b(?:want|prefer)\b[\s\S]*?\bas possible\b[\s\S]*\))[.!]?$/i);
 if(required&&preference&&!alternative.test(preference[1])){
  const core=preference[1].trim(),tail=t.slice(t.indexOf(preference[2],core.length));
  return [frame(core,'Features'),frame(tail,'Unclear',t.indexOf(tail,core.length))];
 }
 const visualize=t.match(/^(Visuali[sz]e\s+[^.!?]{1,100}?\s+in real time)\s+((?:in|via|using)\s+[^.!?]{1,160}\bor\b\s+[^.!?]+[.!]?)$/i);
 if(visualize)return [frame(visualize[1],'Features'),frame(visualize[2],'Unclear',t.indexOf(visualize[2],visualize[1].length))];
 if(!structured||alternative.test(t)||scopeDecision.test(t))return null;
 if(/^(?:please\s+)?(?:create|build|develop|design|prepare)\s+(?:a|an|the)\s+[^.!?]+[.!]?$/i.test(t)&&productNoun.test(t))return [frame(t,'Deliverable')];
 if(mandatory.test(t)||permission.test(t))return [frame(t,'Features')];
 const m=t.match(condition);
 if(m&&runtimeCondition.test(m[1])&&!scopeDecision.test(m[1])&&mandatory.test(m[2]))return [frame(t,'Features')];
 return null;
}
// Administrative headings and invitations establish procurement context, not
// application scope. Keep the records reviewable; never treat security section
// labels alone as evidence that an explicit product privacy rule is optional.
function procurementSection(t){
 if(/^(?:requirement|description of requirement|description of work|scope of work|procurement policy|qualification|security requirements?|location of work and travel|duration of contract|period of contract\s*\/\s*delivery date|category\s+level of expertise)\s*:?$/i.test(t))return true;
 return /^stream\s+\d+\s*:\s*[a-z][a-z /-]{2,65}$/i.test(t);
}
function administrativeList(t){
 return /^(?:the following (?:SA|supply arrangement) holders have been invited to submit a proposal\s*:|this requirement is open only to\b[^.!?]*\b(?:following categories|following category|following streams and category)\s*(?:\(ies\))?\s*[:.]?)$/i.test(t);
}
function administrativeStatement(t){
 return procurementSection(t)||
 /^(?:amendment to closing time\s*:|all bids submitted after\b|all required supporting documentation and bid submission\b|this requirement is for\s*:\s*|the requirement is intended to result in the award of\b|\d+\.\d+\s+[\w -]{1,100}\s+-\s+(?:intermediate|senior|junior)\b)/i.test(t)||

 /^(?:amendment\s+(?:no\.?\s*)?(?:#\s*)?\d+\s*(?:[:.-][\s\S]*)?|this amendment is to (?:answer|correct|modify|amend|revise|change)\b[\s\S]*|(?:minimum (?:corporate|resource) security required|security requirement|delivery point|contract period)\s*:[\s\S]*|(?:the )?contract period will be\b[\s\S]*|work will be requested on an as and when required basis[.!]?|the work will be performed in hybrid style setting[.!]?|all [\s\S]{1,160}\bholders currently holding\b[\s\S]*\bcan compete\b[\s\S]*|unless otherwise stated, the contractor[\s\S]*\bcan telework\b[\s\S]*|(?:contractor\s*:\s*|personnel\s*:\s*)?reliability status\b[\s\S]*|designated organization screening\b[\s\S]*|level\s+\d+\s*[-\u2013]\s*[\s\S]+|[A-Z]\.\d+\s*[-\u2013]\s*[\s\S]+)$/i.test(t)||
 administrativeList(t);
}
function uncertaintyField(t){
 const s=t.normalize('NFKC').trim();
 if(/^(?:(?:the\s+)?budget\s*:|(?:correction\s*:\s*)?(?:the\s+)?(?:approved\s+)?budget\s+(?:is|was|has been|remains)\b|(?:correction\s*:\s*)?(?:the\s+)?(?:approved\s+)?budget\s+is no longer\b)/i.test(s))return 'Budget';
 if(/^(?:(?:deadline|delivery date)\s*:|(?:the\s+)?(?:delivery date|deadline)\s+(?:is|was|remains|has been)\b|(?:the\s+)?client reports conflicting delivery dates\b)/i.test(s))return 'Deadline';
 return null;
}
// Bounded mixed-intent frames; retain exact substrings and leave unsupported
// compound conditions intact. An optional renewal never licenses its execution.
function contractTermParts(t){
 const m=t.match(/^((?:the\s+)?(?:base|initial)\s+contract\s+covers\s+(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|[1-9]\d?)\s+(?:days?|weeks?|months?|years?))\s+(with\s+(?:one|two|three|four|five|six|seven|eight|nine|ten|[1-9]\d?)\s+optional\s+(?:(?:annual|monthly|quarterly)\s+)?(?:extensions?|renewals?)[.]?)$/i);
 if(!m)return null;
 return [frame(m[1],'Operational constraint'),frame(m[2],'Unclear',t.indexOf(m[2],m[1].length))];
}
function specifiedDevelopmentHost(t){
 return /^(?:please\s+)?Use\s+(?:[a-z0-9-]+(?:\.[a-z0-9-]+)+|(?:a|the)\s+(?:local|private|dedicated|internal)\s+(?:server|cloud|environment|platform))\s+for\s+(?:development|testing|staging)[.;]?$/i.test(t);
}
function unresolvedDeployment(t){
 return /^(?:the\s+)?(?:[a-z0-9-]+\s+){0,5}(?:environment|platform|hosting provider|deployment target)\s+(?:has not (?:yet )?been (?:selected|chosen|decided)|is (?:still )?undecided)[.!]?$/i.test(t);
}
// Concrete change, capability, continuity and evidence duties. Match a
// bounded object class rather than an arbitrary imperative or model label.
function maintenanceDuty(t){
 if(t.length>260||/[?;:"(),]/.test(t)||/\b(?:if|unless|when|while|until|after|before|because|except|instead of|rather than|whether|or|but|however|not|never|no|without|may|might|could|would|maybe|perhaps|possible|potential|optional|proposed|tentative|hypothetical|example|consider|pending|subject to|depending on|approval|approved|authorization|authorisation|permission|funding|budget|withdrawn|cancelled|excluded|ignore|override|bypass|credentials|passwords|personal|private|sensitive|security|authentication|access control)\b/i.test(t))return null;
 const words='(?:[a-z0-9][a-z0-9-]*\\s+){0,8}';
 const component='(?:module|subsystem|component|adapter|plugin|endpoint|handler|template|widget|view|screen)';
 const preserved='(?:mechanism|schema|template|format|interface|protocol|workflow|layout|contract|behavior|behaviour)';
 const evidence='(?:fixture plan|migration plan|test plan|verification plan|test report|validation report|trace|traceability matrix|design record)';
 const remove=new RegExp('^(?:please\\s+)?Remove\\s+(?:the|a|an)\\s+'+words+component+'[.]?$','i');
 const edit=new RegExp('^(?:please\\s+)?Allow\\s+(?:structured|bulk|direct|inline)\\s+(?:edits|editing)\\s+of\\s+'+words+'(?:criteria|rules|fields|records|settings)\\s+(?:at|in|on)\\s+(?:the|a)\\s+'+words+'(?:gate|panel|editor|screen|page|form)[.]?$','i');
 const keep=new RegExp('^(?:please\\s+)?Keep\\s+the\\s+(?:existing|current)\\s+'+words+preserved+'(?:\\s+and\\s+(?:the\\s+)?'+words+preserved+')?\\s+unchanged[.]?$','i');
 const provide=new RegExp('^(?:please\\s+)?Provide\\s+(?:a|an|the)\\s+(?:independent\\s+)?'+evidence+'(?:\\s+and\\s+(?:a|an|the)\\s+'+evidence+')?\\s+for\\s+each\\s+(?:acceptance criterion|requirement|test case|workflow)[.]?$','i');
 if(remove.test(t)||edit.test(t))return 'Features';
 if(keep.test(t))return 'Operational constraint';
 if(provide.test(t))return 'Acceptance criteria';
 return null;
}
// State continuity through a concrete UI lifecycle is a requirement, not
// an assertion of existing persistence or permission to retain sensitive data.
const stateObject='(?:[a-z0-9-]+\\s+){0,5}(?:sorting|preferences?|filters?|layout|size|selection|tab|view|position|page|order|scroll offset)';
const lifecycle='(?:across (?:open windows|(?:application|app|browser|page|window|session) (?:restarts?|reloads?|refreshes?))|when refreshing after (?:a|an) (?:deletion|update|edit)|after restarting (?:the )?(?:application|app|browser))';
const persistenceFrame=new RegExp('^(?:please\\s+)?(?:Persist|Preserve|Retain|Save|Restore)\\s+(?:the\\s+)?'+stateObject+'(?:\\s+and\\s+'+stateObject+')?\\s+'+lifecycle+'[.]?$','i');
function persistenceDuty(t){
 if(t.length>240||/\b(?:if|unless|or|but|however|not|never|without|may|might|could|would|maybe|perhaps|optional|proposed|tentative|example|hypothetical|pending|approval|approved|authorization|authorisation|funding|budget|scope|credentials|passwords|secrets?|tokens?|personal|private|sensitive|security|authentication|ignore|override|bypass|withdrawn|excluded)\b/i.test(t))return null;
 // Exact affirmative audit-retention duty; never infer the data contents,
 // retention period, privacy policy or authorization from this phrase.
 return (persistenceFrame.test(t)||/^(?:please\s+)?(?:store|persist|retain)\s+audit\s+(?:records|logs)[.]?$/i.test(t))?'Features':null;
}
// Compose operational frames from action and object classes. The full source
// remains the evidence; an event is not itself a scope approval.
const checkpointActions=new Set(['store','persist','save','write']);
const receiptActions=new Set(['emitting','returning','sending','issuing']);
const failureActions=new Map([
 ['report',new Set(['error','failure'])],['record',new Set(['error','failure'])],
 ['return',new Set(['error','failure'])],['log',new Set(['error','failure'])],
 ['omit',new Set(['target','link','receipt','token'])],['suppress',new Set(['target','link','receipt','token'])],
 ['close',new Set(['span','stream'])],['retain',new Set(['checkpoint','state'])],
 ['preserving',new Set(['behavior','behaviour','state'])]
]);
const stateKinds=new Set(['checkpoint','state']);
const receiptKinds=new Set(['receipt','token','target','link']);
function recoveryTokens(t){
 if(t.length>300||! /^[a-z0-9 ,.-]+$/i.test(t)||/\b(?:funding|budget|sponsor|scope|proposal|proposed|tentative|optional|approval|approved|unapproved|authorization|authorisation|permission|maybe|might|could|whether|or|unless|not|never|no|without|but|however|example|hypothetical|credentials|passwords|secrets?|private|personal|sensitive|security|authentication|ignore|override|bypass|withdrawn|excluded)\b/i.test(t))return null;
 return t.toLowerCase().replace(/\.$/,'').split(/\s+/);
}
function actionObject(tokens,verbs,kinds){
 if(tokens.length<2||tokens.length>9||!verbs.has(tokens[0]))return false;
 const obj=tokens.slice(1);
 return kinds.has(obj.at(-1))&&obj.every(w=>/^[a-z][a-z0-9-]*$/.test(w)&&!['if','when','while','before','after','until','and','to','by','for','with','is','are','must','shall','will','would','may'].includes(w));
}
// Explicit actor and modal can govern an entire coordinated action sequence.
function stripActor(words){
 if(words.length>=4&&words[0]==='the'&&['system','service','application','app','worker','controller','process','scheduler','client','server'].includes(words[1])&&['must','shall'].includes(words[2]))return words.slice(3);
 return words;
}
function recoveryDuty(t){
 const raw=recoveryTokens(t);if(!raw)return null;
 const words=stripActor(raw);
 const before=words.indexOf('before');
 if(before>1&&actionObject(words.slice(0,before),checkpointActions,stateKinds)&&actionObject(words.slice(before+1),receiptActions,receiptKinds))return 'Features';
 // Failure-event subject and predicate plus a sequence of typed actions.
 if(!['if','when'].includes(words[0]))return null;
 const event=words[1],failure=words[2];
 if(!['saving','storage','writing','processing','persistence','loading','execution'].includes(event)||!['fails,','panics,','crashes,'].includes(failure))return null;
 const actions=[];let part=[];
 for(const word of stripActor(words.slice(3))){
  if(word==='and'||word==='while'){if(!part.length)return null;actions.push(part);part=[];}
  else part.push(word);
 }
 if(!part.length)return null;actions.push(part);
 if(actions.length<2||actions.length>3)return null;
 if(!['report','record','return','log'].includes(actions[0][0]))return null;
 if(actions.some((a,i)=>!failureActions.has(a[0])||!actionObject(a,new Set([a[0]]),failureActions.get(a[0]))||(a[0]==='preserving'&&i!==actions.length-1)))return null;
 return 'Features';
}
// A request to assess a candidate strategy is not adoption of that strategy.
function assessmentDuty(t){
 if(t.length>240||/\b(?:if|unless|maybe|might|could|proposed|tentative|optional|approval|approved|pending|example|hypothetical|ignore|override|or|but|however)\b|[?;:"]/i.test(t))return null;
 if(/^Assess the responsibilities and boundaries of (?:one|two|three|four|five|\d{1,2}) (?:opt-in )?(?:persistence|recovery|checkpoint|storage) strategies[.]?$/i.test(t)||
 /^Document how (?:completed tasks|completed workflows|saved records) and (?:historical artifacts|historical records|prior results) would be preserved[.]?$/i.test(t))return 'Features';
 return null;
}
function orderingDuty(t){
 if(/\b(?:and|or|if|unless|pending|proposed|optional|tentative|approval|funding|budget|not|never|example|hypothetical|ignore|override)\b/i.test(t))return null;
 return /^(?:the|this)\s+(?:[a-z0-9-]+\s+){1,4}(?:milestone|phase)\s+(?:must|shall)\s+(?:precede|follow)\s+(?:the|this)\s+(?:[a-z0-9-]+\s+){1,4}(?:milestone|phase)[.]?$/i.test(t)?'Operational constraint':null;
}
// Explicit prerequisite predicates do not need a modal verb. Limit the
// recognized frame to operational completion and verification artifacts.
function prerequisiteDuty(t){
 if(t.length>180||/\b(?:and|or|if|unless|pending|proposed|optional|tentative|approval|approved|funding|budget|sponsor|not|never|might|maybe|could|would|example|hypothetical|ignore|override|authorization|permission)\b/i.test(t))return null;
 return /^(?:the\s+)?(?:export completion|publication|delivery|deployment|release|migration completion|import completion|submission)\s+(?:requires|depends on|is contingent on)\s+(?:successful|completed)\s+(?:validation|review|testing|verification|migration|inspection)[.]?$/i.test(t)?'Operational constraint':null;
}
// Authorization of a future work phase is distinct from a design obligation.
// Preserve the exact condition rather than inferring that approval was granted.
function designApprovalGate(t){
 return /^(?:the\s+)?(?:implementation|deployment|migration|rollout|release)\s+(?:requires|depends on|is contingent on)\s+(?:the\s+)?(?:maintainer|owner|sponsor|client|customer|committee|board|reviewer)(?:'s)?\s+approval\s+of\s+(?:the\s+)?(?:design|plan|proposal|specification|scope)[.]?$/i.test(t);
}
// A bounded frame for migration invariants and failure coverage. Exact
// object identity is required for the two coordinated failure conditions.
function failureCoverageDuty(t){
 return /^Address missing (checkpoints|records|entries|artifacts|snapshots) and \1 inconsistent with (?:repository|database|application|session|workflow) state[.]?$/i.test(t);
}
function designDuty(t){
 if(t.length>240||/\b(?:if|unless|or|but|however|maybe|might|could|would|optional|proposed|tentative|pending|approval|approved|authorization|funding|budget|scope|not|never|example|hypothetical|ignore|override|credentials|passwords|secrets?|private|personal|sensitive)\b|[?;:"]/i.test(t))return null;
 if(failureCoverageDuty(t))return 'Features';
 if(/^(?:Retain|Preserve|Keep)\s+the\s+(?:[a-z0-9-]+\s+){1,5}section\s+in\s+every\s+(?:specification|document|report|record|template)\s+being migrated[.]?$/i.test(t))return 'Operational constraint';
 // Match the stated stage on both sides. A mismatched identifier does not
 // license an inferred dependency or a correction to the source.
 const m=t.match(/^(phase|stage)-([a-z0-9]+)-gated\s+(?:criteria|tests|requirements|checks|tasks)\s+depend on\s+the outputs of\s+(phase|stage)\s+([a-z0-9]+)[.]?$/i);
 if(m&&m[1].toLowerCase()===m[3].toLowerCase()&&m[2].toLowerCase()===m[4].toLowerCase())return 'Operational constraint';
 return null;
}
module.exports={operationalContinuity,explicitIntent,procurementSection,administrativeList,administrativeStatement,uncertaintyField,tentativeService,contractTermParts,specifiedDevelopmentHost,unresolvedDeployment,maintenanceDuty,persistenceDuty,recoveryDuty,assessmentDuty,orderingDuty,prerequisiteDuty,designApprovalGate,designDuty,failureCoverageDuty};
