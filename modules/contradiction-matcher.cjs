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
module.exports={identity,withdrawal,matches,conditionalApproval};
