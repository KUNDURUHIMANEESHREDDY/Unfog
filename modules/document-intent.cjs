'use strict';
// Source-local intent frames. These are conservative English grammar recognizers,
// not approvals or a replacement for the model on unrecognized statements.
const productNoun=/\b(?:system|solution|platform|application|app|portal|register|catalogue|tracker|ledger|journal|archive|dashboard|website|workbench|service|software|tool|calendar|roster|repository)\b/i;
const alternative=/\b(?:or|either|neither|instead of)\b/i;
const tentative=/\b(?:maybe|perhaps|might|could|optional|hypothetical|example|subject to|pending|if approved|not approved|withdrawn|not required)\b/i;
const productActor='(?:system|solution|application|app|portal|platform|software|service|dashboard|website|register|tracker|ledger|catalogue|archive|workbench|tool)';
const people='(?:staff|users?|members?|operators?|technicians?|volunteers?|administrators?|reviewers?|archivists?|curators?|coordinators?|supervisors?|editors?|learners?|researchers?|surveyors?|gardeners?|teachers?|students?|customers?|employees?|drivers?|mechanics?|applicants?|participants?|librarians?|inspectors?|contractors?|suppliers?|providers?)';
const role='(?:[a-z-]+\\s+){0,3}'+people;
const action='(?:record|track|show|support|export|filter|publish|implement|save|send|allow|retain|preserve|provide|display|search|sort|download|upload|create|edit|delete|manage|generate|notify|assign|review|print|store|validate|list|update|accept|reject|calculate|archive|schedule|book|reserve|select|view|inspect|import|enable|disable|add|remove|restrict|log|prevent|capture|document|associate|check|configure|maintain|release|restore|approve|change|block)';
const mandatory=new RegExp('^(?:the\\s+)?(?:'+productActor+'|'+role+')\\s+(?:must|shall)\\s+'+action+'\\s+[^.!?]+[.!]?$', 'i');
const permission=new RegExp('^(?:only\\s+(?:the\\s+)?'+role+'\\s+may\\s+'+action+'\\s+[^.!?]+|(?:the\\s+|other\\s+)?'+role+'\\s+may\\s+'+action+'\\s+their own\\s+[^.!?]+)[.!]?$', 'i');
const condition=/^(?:if|when)\s+([^,;.!?]{2,150}),\s*(.+)$/i;
const runtimeCondition=/\b(?:validation|upload|export|import|booking|appointment|reservation|loan|order|request|record|batch|quantity|instrument|item|task|slot|payment)\b/i;
const scopeDecision=/\b(?:funding|budget|scope|proposal|grant|project approval|sponsor approval|committee approval)\b/i;
const frame=(text,field,start=0)=>({text,field,start});
function explicitIntent(t,{structured=false,required=false}={}){
 if(tentative.test(t))return null;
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
 const preference=t.match(/^(.+?)\s*-\s*(\([^.!?]*\b(?:want|prefer)\b[\s\S]*?\bas possible\b[\s\S]*\))[.!]?$/i);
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
module.exports={explicitIntent};
