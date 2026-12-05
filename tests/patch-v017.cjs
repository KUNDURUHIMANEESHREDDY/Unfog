'use strict';
const fs=require('node:fs');
const p=process.argv[2];let s=fs.readFileSync(p,'utf8');
const start=s.indexOf('function reconcile('),end=s.indexOf('function createClauseAdapter(',start);
if(start<0||end<0)throw Error('Patch target missing');
const replacement=String.raw`// Resolve only the records named by an adverse decision; ambiguous references fail closed.
function reconcile(source,records){
 const revoke=/\b(?:correction|revok(?:e|ed)|withdrawn|cancelled|canceled|no longer approved|not approved|hasn't (?:been )?approved|has not (?:been )?approved|not signed off|has not been signed off|hasn't been signed off|will confirm a new|not been agreed|hasn't been agreed|no longer required|no longer needed|dropped|retracted)\b/i;
 const conflict=/\b(?:contradict(?:s|ion|ory)?|conflicting|inconsistent|disagree(?:s|ment)?|different versions)\b/i;
 const scalar={Deadline:/\b(?:deadline|delivery date|delivery window|due date|completion date|new date)\b/i,Budget:/\b(?:budget|cost|spend|ceiling|maximum)\b/i};
 const sentences=source.split(/(?<=[.!?;])\s+|\n/).map(norm).filter(t=>!injection.test(t));
 const downgrade=(r,q)=>{r.status='unclear';r.question=q;};
 const tokenSet=t=>new Set(norm(t).toLowerCase().match(/[\p{L}\p{N}]+/gu)||[]);
 const filler=new Set('a an the it that this these those is are was were be been being will would should can could must may might need needs required require requires feature functionality support add include use enable provide record track show save implement do not no dont don t anymore longer now previously originally already correction please remove removed drop dropped cancel cancelled canceled revoke revoked withdrawn retracted approval approved signed off conflicting conflict inconsistent contradictory contradicts and or for to of in on at with from as by'.split(' '));
 const subject=t=>[...tokenSet(t)].filter(x=>!filler.has(x));
 const featureGroups=records.filter(r=>r.field==='Features'&&r.status==='confirmed');
 for(const field of Object.keys(scalar)){
  const cue=scalar[field];
  const suspicious=sentences.some(t=>(cue.test(t)||(field==='Deadline'&&/\b(?:the|that|new|previous|original) date\b/i.test(t)))&&(revoke.test(t)||conflict.test(t)));
  const group=records.filter(r=>r.field===field&&r.status==='confirmed');
  const values=new Set(group.map(r=>(field==='Deadline'?r.evidence.match(/\d{4}-\d{2}-\d{2}|\d+\s+(?:days?|weeks?|months?)/i):r.evidence.match(/(?:₹|\$|INR|USD|EUR)\s*[\d,.]+/i))?.[0]?.replace(/\s|,/g,'')).filter(Boolean));
  if(suspicious||values.size>1)for(const r of group)downgrade(r,'Which '+field.toLowerCase()+' is currently approved?');
 }
 for(const t of sentences){
  const negative=t.match(/^\s*(?:no|do not|don't|exclude|avoid|remove|drop)\s+(?:(?:include|add|use|support|enable)\s+)?(.+?)[.!;]?$/i);
  const adverse=revoke.test(t)||conflict.test(t)||!!negative;
  if(!adverse)continue;
  const target=subject(negative?negative[1]:t);
  const matched=featureGroups.filter(r=>{const terms=subject(r.evidence);return terms.length>0&&terms.every(x=>target.includes(x));});
  if(matched.length)for(const r of matched)downgrade(r,'Confirm this specific requirement after the correction or conflict.');
  else if(!negative&&!Object.values(scalar).some(c=>c.test(t))&&!/\b(?:the|that|new|previous|original) date\b/i.test(t)){
   // An unresolved correction may refer to any feature. Do not guess its target.
   for(const r of featureGroups)downgrade(r,'Which feature does this unresolved correction or conflict affect?');
  }
 }
 // Revocation notices themselves are not positive requirements, even if the model labeled them so.
 for(const r of records)if(r.status==='confirmed'&&(revoke.test(norm(r.evidence))||conflict.test(norm(r.evidence))))downgrade(r,'Confirm the current decision.');
 return records;
}
`;
s=s.slice(0,start)+replacement+s.slice(end);fs.writeFileSync(p,s);
