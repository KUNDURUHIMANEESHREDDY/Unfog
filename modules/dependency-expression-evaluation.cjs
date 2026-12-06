'use strict';
// Research only: facts are hypothetical inputs, never derived from speaker claims.
// No output constitutes scope activation or authenticated approval.
const {extractSemanticDependencies}=require('./semantic-dependency-research.cjs');
const atom=x=>JSON.stringify([x.name,x.condition]);
const leaves=x=>x.kind==='leaf'?[x]:x.children.flatMap(leaves);
const evidence=xs=>[...new Map(xs.map(e=>[e.span.join(':'),e])).values()].sort((a,b)=>a.span[0]-b.span[0]);
function truth(x,get){
 if(x.kind==='leaf')return get(x);
 const values=x.children.map(c=>truth(c,get));
 if(x.kind==='and')return values.includes(false)?false:values.every(v=>v===true)?true:null;
 return values.includes(true)?true:values.every(v=>v===false)?false:null;
}
function evaluateDependencyClaims(source,facts=[]){
 if(!Array.isArray(facts)||facts.length>160)throw Error('Invalid hypothetical facts');
 const states=new Map();
 for(const f of facts){
  if(!f||typeof f.name!=='string'||!['required','included','approved'].includes(f.condition)||!['met','blocked','unknown'].includes(f.state))throw Error('Invalid hypothetical fact');
  const k=atom(f),s=states.get(k)||new Set();s.add(f.state);states.set(k,s);
 }
 function get(x){
  if(x.condition==='approved')return null;
  const s=states.get(atom(x));
  if(!s||s.size!==1||s.has('unknown'))return null;
  return s.has('met');
 }
 const parsed=extractSemanticDependencies(source),byName=new Map();
 const add=(x,polarity,ev)=>{
  if(!byName.has(x.from))byName.set(x.from,{positive:[],negative:[]});
  byName.get(x.from)[polarity].push({expression:x.expression,evidence:ev});
 };
 for(const x of parsed.accepted)add(x,'positive',x.evidence);
 for(const x of parsed.denials)add(x,'negative',x.evidence);
 for(const x of parsed.conflicts){add(x,'positive',x.positiveEvidence);add(x,'negative',x.negativeEvidence);}
 const decisions=[];
 // Bound the total Boolean search per brief, not just the individual expression.
 let budget=65536;
 for(const [from,{positive,negative}] of byName){
  const combined=positive.length===1?positive[0].expression:{kind:'and',children:positive.map(p=>p.expression)};
  const positiveLeaves=leaves(combined),positiveAtoms=new Set(positiveLeaves.map(atom)),positiveNames=new Set(positiveLeaves.map(l=>l.name)),conflicts=[];
  for(const n of negative){
   const negativeLeaves=leaves(n.expression),overlap=negativeLeaves.some(l=>positiveAtoms.has(atom(l)));
   if(!negativeLeaves.some(l=>positiveNames.has(l.name)))continue;
   let kind='qualifier-review',counterexample=null;
   if(overlap){
    const keys=[...new Set([...positiveAtoms,...negativeLeaves.map(atom)])].sort();
    if(keys.length>12||2**keys.length>budget)kind='analysis-limit';
    else{
     // P implies D iff no Boolean assignment makes P true and D false.
     // A relationship denial is a claim about necessity, not a false runtime fact.
     kind='entailed-denial';
     for(let mask=0;mask<2**keys.length;mask++){
      budget--;
      const assignment=new Map(keys.map((k,i)=>[k,!!(mask&(1<<i))]));
      const lookup=x=>assignment.get(atom(x));
      if(truth(combined,lookup)===true&&truth(n.expression,lookup)===false){
       kind='overlap-review';
       counterexample=keys.map(k=>({atom:JSON.parse(k),value:assignment.get(k)}));
       break;
      }
     }
    }
   }
   conflicts.push({kind,positiveEvidence:evidence(positive.flatMap(x=>x.evidence)),negativeEvidence:n.evidence,counterexample});
  }
  const value=positive.length?truth(combined,get):null;
  const state=conflicts.length?'relationship-review':parsed.reviews.length?'source-review':!positive.length?'no-positive-claim':value===true?'conditions-met':value===false?'blocked':'unresolved';
  decisions.push({from,state,conflicts,expression:positive.length?combined:null,evidence:evidence([...positive,...negative].flatMap(x=>x.evidence).concat(parsed.reviews.flatMap(r=>r.evidence)))});
 }
 return {decisions,reviews:parsed.reviews,approvalAutomation:'locked',hypothetical:true};
}
module.exports=Object.freeze({evaluateDependencyClaims});
