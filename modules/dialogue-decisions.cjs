'use strict';
// Source-ordered dialogue decisions. Speaker attribution is not authentication.
const refusal=/\b(?:not approving|(?:do not|don't|cannot|can not|can't) approve|not authoriz(?:ing|ed)|not authoris(?:ing|ed)|waiting for (?:written )?(?:approval|authorization|authorisation|sign-off)|(?:needs?|requires?) (?:our |a |separate )?(?:privacy review|approval|authorization|authorisation)|(?:put|set) .{1,120} aside|(?:a|another) separate proposal|would prefer|would like|more ambitious alternative|not part of (?:the |our )?(?:scope|estimate|cost estimate)|not start (?:it|them) now)\b/i;
const referentialRefusal=/^(?:that|this|it|the latter|the former)\s+(?:is|was)\s+not\s+(?:approved|required|authorized|authorised)[.!]?$/i;
const endorsement=/^(?:that|this|it)\s+(?:sounds (?:good|great)|(?:is|was) (?:fine|acceptable|approved)|works for (?:me|us))\b/i;
const authority=/^(?:only\s+(?:the\s+)?[\w -]{2,45}\s+can\s+approve\b|(?:i|we)\s+(?:do not|don't)\s+have authority\b)/i;
const permission=/^(?:only\s+(?:assigned|authorized|authorised|designated)\s+[\w-]+(?:\s+[\w-]+){0,2}\s+may\s+(?:view|retrieve|download|access|edit)\s+[^.!?]{2,180}|[\w-]+s\s+may\s+(?:view|retrieve|download|access|edit)\s+their\s+own\s+[^.!?]{2,180})[.!]?$/i;
const prerequisite=/^before\s+[^,.!?]{3,130},\s+(?:the\s+|a\s+|an\s+)?[\w-]+(?:\s+[\w-]+){0,3}\s+must\s+(?:verify|check|review|validate|sign|approve|record|inspect|confirm)\s+[^.!?]{2,220}[.!]?$/i;
const mandatory=/^(?:the\s+)?(?:system|application|portal|platform|software|service|dashboard|website|app)\s+(?:must|shall)\s+(?:integrate|allow|retain|store|record|provide|generate|publish|export|enable|send|notify|display|create|manage|restrict|validate|track|support|prevent|require)\s+[^.!?]{2,220}[.!]?$/i;
const unsafePositive=/\b(?:maybe|might|could|whether|optional|proposed|proposal|hypothetical|example|if|unless|subject to|pending|but|however|or|until|not approved)\b/i;
const unresolvedAuthority=/^(?:we|i|our team)\s+(?:must|need to|have to)\s+(?:settle|establish|determine|clarify|resolve|decide|find out)\s+(?:who|whether|which|how|what)\b/i;
const ordinalMandatory=/^(?:first|second|third|finally|next),\s+((?:the\s+)?(?:system|application|portal|platform|software|service|dashboard|website|app)\s+(?:must|shall)\s+(?:integrate|allow|retain|store|record|provide|generate|require|support)\s+[^.!?]{2,200}[.!]?)$/i;
const admissionPrerequisite=/^(?:a|an|the)\s+[\w-]+(?:\s+[\w-]+){0,4}\s+cannot\s+(?:go into|enter|be added to|be entered into|be released from)\s+(?:the\s+)?[\w-]+(?:\s+[\w-]+){0,4}\s+until\s+(?:the\s+|a\s+|an\s+)?[\w-]+(?:\s+[\w-]+){0,3}\s+(?:accepts|verifies|validates|signs|approves)\s+[^.!?]{2,150}[.!]?$/i;
const vaguePrivacy=/^(?:we|i|our team)\s+(?:need to|must|should)\s+ensure\b[^.!?]{0,220}\b(?:strict|strong|appropriate|adequate|robust)\s+privacy\s+controls\b/i;
const pronounDuty=/^it\s+(?:must|shall)\s+(?:also\s+)?(?:allow|provide|support|integrate|record|generate|retain|display|enable|require)\s+[^.!?]{2,220}[.!]?$/i;
// Objectives describe intent; continuity constraints describe conditions, not deliverables.
const objective=/^(?:(?:our|the (?:project|programme|program|client's))\s+(?:objective|goal|aim)\s+is\s+to\s+(?:replace|reduce|improve|simplify|consolidate|streamline|increase|distinguish)\b|(?:in the new workflow,\s+)?we need to distinguish\b)/i;
const continuity=/^(?:we need|the client requires)\s+(?:the\s+)?[^,.!?]{2,80}\s+to\s+(?:remain|stay)\s+(?:in service|available|operational|online)\s+(?:while|during|throughout)\s+[^.!?]{2,150}[.!]?$/i;
const vagueReference=/^(?:we|i|our team)\s+(?:need to|must|shall)\s+(?:develop|implement|build)\s+(?:the\s+)?(?:core|basic|existing|agreed)\s+functionality\s+(?:as defined by|based on|according to)\b/i;
const reaffirmation=/^(?:the\s+)?[\w-]+(?:\s+[\w-]+){0,5}\s+(?:approval|requirement|restriction)\s+(?:must stay|stays|remains mandatory|is still part of the plan)[.!]?$/i;
const relativeNarrative=/^(?:our|the)\s+(?:current|existing|previous|legacy)\s+(?:process|workflow|system)\b[^.!?]{0,250}\b(?:that|which)\s+(?:the\s+)?(?:new\s+)?(?:tool|system|application|portal|platform)\s+(?:must|shall)\b/i;
// Operational approval is a workflow duty, not approval of project scope.
const approvalDuty=/^(?:the\s+)?(?:staff|coordinators|managers|administrators|inspectors|supervisors|reviewers|registrars|operators|technicians|tutors|teachers|officers)\s+(?:must|shall)\s+approve\s+(?:the\s+)?(?:[a-z-]+\s+){1,4}(?:requests|applications|bookings|reservations|transfers|returns|renewals|claims|orders)[.!]?$/i;
const approvalRisk=/\b(?:scope|project|funding|budget|proposal|proposed|publication|disclosure|export|sharing|release|private|personal|confidential|sensitive|integration|expansion|additional|optional|hypothetical|example|if|unless|pending|subject to|or|not|withdrawn|cancelled)\b/i;
const approvalAuthorization=/^(?:the\s+)?(?:staff|coordinators|managers|administrators|inspectors|supervisors|reviewers|registrars|operators|technicians|tutors|teachers|officers)\s+(?:must|shall)\s+approve\b/i;
function decisionKind(text){if(approvalAuthorization.test(text)&&approvalRisk.test(text))return 'Unclear';if(approvalDuty.test(text)&&!approvalRisk.test(text))return 'Features';if(vagueReference.test(text)||reaffirmation.test(text)||relativeNarrative.test(text))return 'Unclear';if(!/\b(?:proposal|proposed|hypothetical|example|optional|maybe|might|could|whether|pending|subject to|unless|if)\b/i.test(text)){if(objective.test(text))return 'Objective';if(continuity.test(text))return 'Operational constraint';}if(vaguePrivacy.test(text))return 'Unclear';if(!/\b(?:proposal|proposed|hypothetical|example|optional|maybe|might|could|whether|funding|budget|scope change)\b/i.test(text)&&(ordinalMandatory.test(text)||admissionPrerequisite.test(text)))return 'Features';if(refusal.test(text)||referentialRefusal.test(text)||endorsement.test(text)||authority.test(text)||unresolvedAuthority.test(text))return 'Unclear';if(!unsafePositive.test(text)&&(permission.test(text)||prerequisite.test(text)||mandatory.test(text)&&!/[;,]/.test(text)))return 'Features';return null;}
const words=t=>new Set(t.toLowerCase().match(/[a-z]+/g)||[]);
const noise=new Set('i we the a an to of for on in is are was were can could must shall will may do not approve approving approval publication publish authorized authorised authorization authorisation records system portal application feature proposal scope today only have authority'.split(' '));
const terms=t=>[...words(t)].filter(x=>!noise.has(x));
// This is a candidate conflict identity, not legal equivalence or authenticated authority.
const actionGroup='(?:publish|export|disclose|share|release|reveal|expose|publication|exporting|disclosure|sharing|release|publication of)';
function disclosureObject(t){
 const m=t.match(new RegExp('^(?:the\\s+)?(?:system|application|portal|platform|software|service|dashboard|website|app)\\s+(?:must|shall|will)\\s+'+actionGroup+'\\s+([^.!?]{2,150})[.!]?$', 'i'));
 return m?objectKey(m[1]):null;
}
function objectKey(t){
 if(/\b(?:and|or|except|unless|if|when|but|to|for|with|without|not)\b/i.test(t)||/[,;:]/.test(t))return null;
 return t.toLowerCase().replace(/^(?:the|these|those)\s+/,'').replace(/\s+/g,' ').trim();
}
function objectionObject(t){
 const m=t.match(new RegExp('(?:\\b(?:do not|don\\x27t|cannot|can not|can\\x27t) approve|\\bnot approving|\\bcan approve)\\s+(?:the\\s+)?'+actionGroup+'\\s+(?:of\\s+)?([^.!?]{2,150})[.!]?$', 'i'));
 return m&&(authority.test(t)||refusal.test(t))?objectKey(m[1]):null;
}
function contextualField(c,previous,field){
 if(!c.speaker||!pronounDuty.test(c.text))return field;
 // An immediately preceding explicit product obligation supplies the referent.
 // Never inherit commitment from a suggestion, narrative or unresolved decision.
 const prior=previous?.text||'';
 if(!previous?.speaker||previous.forced!=='Features'||(!mandatory.test(prior)&&!ordinalMandatory.test(prior))||unsafePositive.test(c.text))return 'Unclear';
 return 'Features';
}
function admission(c,field){
 if(!c.speaker||field==='Ignore'||field==='Unclear'||c.forced)return field;
 // Positive suggestions require an affirmative source cue; otherwise preserve for review.
 const t=c.text;
 const explicit=/\b(?:must|shall|is required to|are required to|will (?:supply|provide|deliver)|may (?:view|download|retrieve|access|edit)|can (?:view|download|retrieve|access|edit))\b/i;
 const directive=/^(?:please\s+)?(?:build|create|develop|design|implement|provide|record|track|retain|restrict|export|import|show|display|notify|allow|enable|generate|store|send|support|add|remove|configure|deploy)\b/i;
 const structured=/^(?:acceptance criteria|deadline|delivery date|the delivery deadline|the budget|budget|target audience|users)\b/i;
 const commitment=/^(?:we (?:need|require|want)|our (?:goal|objective) is|the (?:client|contractor) (?:will|must|shall)|the requested deliverable is)\b/i;
 if(explicit.test(t)||directive.test(t)||structured.test(t)||commitment.test(t))return field;
 return 'Unclear';
}
function reconcileDialogue(clauses,records){
 const ordered=clauses.filter(c=>c.speaker).sort((a,b)=>a.start-b.start);
 const byStart=new Map(records.map(r=>[r.span[0],r]));
 const downgrade=(r,c,reason)=>{if(!r||r.status!=='confirmed')return;r.status='unclear';r.question=reason;r.decisionEvidence={speaker:c.speaker,span:[c.start,c.start+c.text.length]};};
 // Collect authorization objections across the source. A later positive assertion does not
 // resolve an earlier objection; a human must establish authority and consent.
 const objections=ordered.map(c=>({c,key:objectionObject(c.text)})).filter(x=>x.key);
 for(const r of records){
  if(r.status!=='confirmed'||r.field!=='Features')continue;
  const key=disclosureObject(r.evidence);
  const conflict=key&&objections.find(x=>x.key===key);
  if(conflict)downgrade(r,conflict.c,'Resolve the source-linked disclosure authorization conflict; speaker authority and recipient scope require review.');
 }
 for(let i=0;i<ordered.length;i++){
  const c=ordered[i],r=byStart.get(c.start);
  if(referentialRefusal.test(c.text)){
   const prior=ordered[i-1],prev=prior&&byStart.get(prior.start);
   if(prev?.status==='confirmed'&&prev.field==='Features')downgrade(prev,c,'Confirm the referenced requirement after the refusal.');
  }else if(refusal.test(c.text)&&/\b(?:not approving|do not approve|don't approve|cannot approve|not authoriz(?:ing|ed)|waiting for)\b/i.test(c.text)){
   const target=terms(c.text);
   if(target.length)for(const prev of records){if(prev.span[0]>=c.start||prev.field!=='Features'||prev.status!=='confirmed')continue;const subject=terms(prev.evidence);if(subject.length&&subject.every(x=>target.includes(x)))downgrade(prev,c,'Confirm the named requirement after the authorization objection.');}
  }
 }
 return records;
}
module.exports={decisionKind,reconcileDialogue,referentialRefusal,admission,contextualField};
