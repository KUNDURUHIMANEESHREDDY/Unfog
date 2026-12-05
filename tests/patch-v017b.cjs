'use strict';
const fs=require('node:fs');const p=process.argv[2];let s=fs.readFileSync(p,'utf8');
const edits=[
 ["no longer needed|dropped|retracted)","no longer needed|dropped|retracted|out of scope|excluded)"],
 ["feature functionality support add include use enable provide record track show save implement", "feature functionality support offer add include use enable provide record track show save implement"],
 ["retracted approval approved signed off conflicting", "retracted approval approved signed off out scope excluded conflicting"],
 ["else if(!negative&&!Object.values(scalar).some(c=>c.test(t))&&!/\\b(?:the|that|new|previous|original) date\\b/i.test(t)){", "else if(!negative&&!Object.values(scalar).some(c=>c.test(t))&&!/\\b(?:the|that|new|previous|original) date\\b/i.test(t)&&target.length===0){"],
 ["a (?:small |simple |basic |lightweight )?(?:tool|workspace|roster|register|platform|system|dashboard|website|form|app)","a (?:small |simple |basic |lightweight )?(?:tool|workspace|roster|register|platform|system|dashboard|website|form|app|directory|portal|tracker|catalogue|journal|ledger|calendar)"]
];
for(const [a,b] of edits){if(!s.includes(a))throw Error('Missing patch target: '+a);s=s.replace(a,b);}fs.writeFileSync(p,s);
