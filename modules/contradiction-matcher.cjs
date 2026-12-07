'use strict';
// Bounded identity grammar. No fuzzy similarity, no authority promotion.
const forms=Object.freeze({
 send:'send',sending:'send',export:'export',exporting:'export',share:'share',sharing:'share',
 publish:'publish',publishing:'publish',notify:'notify',notifying:'notify',archive:'archive',archiving:'archive',
 generate:'generate',generating:'generate',retain:'retain',retaining:'retain',release:'release',releasing:'release',
 disclose:'disclose',disclosing:'disclose',record:'record',recording:'record',store:'store',storing:'store',
 import:'import',importing:'import',download:'download',downloading:'download',upload:'upload',uploading:'upload',
 display:'display',displaying:'display',create:'create',creating:'create',delete:'delete',deleting:'delete',
 update:'update',updating:'update',remove:'remove',removing:'remove',enable:'enable',enabling:'enable',
 disable:'disable',disabling:'disable'
});
const nouns=Object.freeze({exports:'export',export:'export',imports:'import',import:'import',downloads:'download',download:'download',uploads:'upload',upload:'upload',publication:'publish'});
const generic=/^(?:system|application|app|portal|platform|software|service|dashboard|website|tool|tracker|register)$/;
const clean=t=>t.normalize('NFKC').replace(/[\u200b-\u200f\u202a-\u202e\u2060-\u206f\ufeff]/g,'').trim().toLowerCase().replace(/[.!;]$/,'').replace(/\s+/g,' ');
const risky=/\b(?:and|or|but|except|unless|if|when|while|before|after|until|without|not|never|only|optional|proposed|pending|example|hypothetical)\b/;
function objectKey(t){
 t=t.replace(/^(?:the|a|an) /,'').replace(/ again$/,'');
 if(!/^[\p{L}\p{N}][\p{L}\p{N} -]{1,159}$/u.test(t)||risky.test(t))return null;
 // Only a bounded list of count nouns: do not stem qualifiers or arbitrary words.
 return t.replace(/\b(notes|reports|offers|summaries|schedules|receipts|records|details|messages|histories|photographs|identifiers|addresses|members|logs|files|documents|invitations|entries|requests|notifications|directories|lists)$/,(x)=>({summaries:'summary',histories:'history',addresses:'address',entries:'entry',directories:'directory'}[x]||x.slice(0,-1)));
}
function identity(t,notice=false){
 t=clean(t);
 let actor=null;
 const a=t.match(/^(?:the )?([a-z][a-z -]{0,60}?) (?:must|shall|will|is required to) (.+)$/);
 if(a){actor=a[1];t=a[2];}
 if(!notice&&!a)return null;
 let hit=t.match(/^([a-z]+) (.+)$/),action=hit&&Object.hasOwn(forms,hit[1])&&forms[hit[1]],obj=action&&objectKey(hit[2]);
 if(!action&&notice){hit=t.match(/^(.+?) ([a-z]+)$/);action=hit&&Object.hasOwn(nouns,hit[2])&&nouns[hit[2]];obj=action&&objectKey(hit[1]);}
 return action&&obj?{actor,action,object:obj}:null;
}
// An imperative has no named actor. Admit only canonical action verbs and
// the same bounded object grammar; do not infer an actor or parse a gerund
// or noun phrase as an obligation.
function candidateIdentity(text){
 const explicit=identity(text);
 if(explicit)return explicit;
 const t=clean(text),hit=t.match(/^([a-z]+) (.+)$/);
 if(!hit||!Object.hasOwn(forms,hit[1])||forms[hit[1]]!==hit[1])return null;
 return identity(t,true);
}
function withdrawal(t){
 t=clean(t);
 const suffix=t.match(/^(?:correction:\s*)?(.+?) (?:is|are|was|were) (?:excluded(?: from (?:this|the) release)?|outside the agreed scope|out of scope|withdrawn|no longer (?:approved|required|needed)|not approved|revoked|cancelled|canceled)$/);
 const prefix=t.match(/^(?:the )?(?:board|client|committee|sponsor|customer|project owner|we) (?:has |have )?(?:withdrawn permission to|revoked permission to|not approved|not authorized|not authorised) (.+)$/);
 return suffix?identity(suffix[1],true):prefix?identity(prefix[1],true):null;
}
function matches(target,candidate){
 return !!target&&!!candidate&&target.action===candidate.action&&target.object===candidate.object&&
 (target.actor===candidate.actor||(!target.actor&&generic.test(candidate.actor||'')));
}
function conditionalApproval(t){return /^\s*(?:if|unless|once|when|whenever)\s+(?:the\s+)?(?:board|sponsor|client|committee|customer|project owner)\s+(?:approves?|authori[sz]es?|agrees?|signs? off)\b[^.!?,]{0,120}\b(?:funding|scope|budget|authorization|permission|proposal|additional work)\b[^.!?,]*,/i.test(t);}
// Scope notices differ from an operation such as cancelling an appointment.
// A work-level decision may refer to several earlier requirements; without a
// reliable mapping hold the earlier scope for review, never assert its removal.
function workScopeHold(text){
 const t=text.normalize('NFKC').trim();
 if(/[?"]/.test(t)||/\b(?:example|hypothetical|might|maybe|could|would|unless|if|should|not yet)\b/i.test(t))return false;
 return /^(?:After (?:discovery|review|discussion|assessment),\s+)?(?:the (?:client|customer|sponsor|project owner|team|committee|board)(?: and the team)?|we|[A-Z][A-Za-z0-9-]{1,30} and the team)\s+(?:(?:has|have)\s+)?(?:agreed|decided)\s+not to (?:pursue|proceed with)\s+(?:(?:this|the)\s+(?:project|work|initiative|implementation)|the\s+(?:[a-z0-9-]+\s+){1,6}(?:work|project|initiative|implementation))(?:\s+(?:at this time|for now))?[.!]?$/i.test(t);
}
function scopeNotice(text){
 const t=text.normalize('NFKC').trim();
 if(workScopeHold(t)||shorthandRemoval(t))return true;
 if(/[?":;]/.test(t)||/\b(?:if|unless|might|maybe|could|would|hypothetical|example|rather than|but|however)\b/i.test(t))return false;
 return /^Defer\s+[^.!?]{1,180}\s+to\s+(?:later work|a later phase|a future release|a future ticket)[.!]?$/i.test(t)||
 /^(?:the\s+)?(?:original\s+)?(?:acceptance criterion|acceptance criteria|requirement|requirements)\s+[^.!?]{1,160}\s+(?:was|were|is|are)\s+struck out[.!]?$/i.test(t)||
 /^[^.!?]{1,220}\s+(?:is|are|was|were)\s+outside\s+(?:this work|the scope of this work|this ticket|this release)[.!]?$/i.test(t)||
 /^(?:changes to|implementation of|support for|work on)\s+[^.!?]{1,160}\s+(?:is|are|was|were)\s+(?:deliberately\s+)?deferred(?:\s+to\s+(?:later work|a later phase|a future release))?[.!]?$/i.test(t);
}
// Narrow identity of a removed language shorthand. Match both the keyword
// and its visibility/access qualifier, never mere token overlap.
function shorthandRemoval(text){
 const m=clean(text).match(/^(?:the )?(?:new )?([a-z][a-z0-9-]{0,30}) (visibility|access) shorthand was removed after (?:the )?earlier approval and implementation$/);
 return m?{keyword:m[1],qualifier:m[2]}:null;
}
function shorthandMatches(target,text){
 const m=clean(text).match(/^permit (?:the )?([a-z][a-z0-9-]{0,30}) keyword as shorthand for ([a-z][a-z0-9-]{0,30})-level (visibility|access)$/);
 return !!m&&target.keyword===m[1]&&target.keyword===m[2]&&target.qualifier===m[3];
}
module.exports={identity,candidateIdentity,withdrawal,matches,conditionalApproval,workScopeHold,scopeNotice,shorthandRemoval,shorthandMatches};
