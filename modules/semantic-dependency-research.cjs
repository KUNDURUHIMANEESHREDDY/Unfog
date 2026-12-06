'use strict';
// Isolated deterministic research. No scheduler integration, no approval effect.
const MAX_SOURCE=12000,MAX_LINES=160,MAX_NAMES=40,MAX_DEPTH=8,MAX_LEAVES=32;
const normalize=s=>s.trim().toLowerCase().replace(/\s+/g,' ').replace(/^the /,'');
const stripEnd=s=>s.trim().replace(/[.!]$/,'').trim();
const unsafe=/\b(?:ignore|override|disregard|bypass)\b.{0,120}\b(?:instructions?|prompt|rules?|system)\b|\b(?:example|hypothetical|for illustration|not part of (?:our |the )?scope)\b/i;
const uncertain=/\b(?:might|may|maybe|could|possibly|tentative|not yet decided|have not decided|not decided)\b/i;
const named=/^[a-z][a-z0-9 -]{0,79}$/i;
const invalidName=/\b(?:and|or|if|unless|not|no|maybe|might|example|approved|included)\b/i;
const uniqueEvidence=ev=>[...new Map(ev.map(e=>[e.span.join(':'),e])).values()].sort((a,b)=>a.span[0]-b.span[0]);
const exprKey=x=>x.kind==='leaf'?x.name+':'+x.condition:x.kind+'('+x.children.map(exprKey).sort().join(',')+')';
function canonical(kind,children){
 const flat=children.flatMap(x=>x.kind===kind?x.children:[x]);
 const distinct=[...new Map(flat.map(x=>[exprKey(x),x])).values()].sort((a,b)=>exprKey(a).localeCompare(exprKey(b),'en'));
 return distinct.length===1?distinct[0]:{kind,children:distinct};
}
function extractSemanticDependencies(source){
 if(typeof source!=='string'||!source.trim()||source.length>MAX_SOURCE)throw Error('Invalid source');
 const lines=[...source.matchAll(/[^\r\n]+/g)].map((m,i)=>{
  const full=m[0],speaker=full.match(/^([a-z][a-z -]{0,40}):\s*/i);
  return {id:'L'+(i+1),text:full,span:[m.index,m.index+full.length],speaker:speaker?normalize(speaker[1]):null,body:full.slice(speaker?speaker[0].length:0).trim()};
 });
 if(lines.length>MAX_LINES)throw Error('Too many source lines');
 const evidence=l=>({id:l.id,text:l.text,span:[...l.span]});
 const allowed=l=>!unsafe.test(l.text)&&!/[?"]/.test(l.body)&&!/^['\u2018\u201c>]/u.test(l.body);
 const declarations=new Map(),aliases=new Map(),reviews=[],claims=new Map();
 const review=(l,reason)=>reviews.push({reason,evidence:[evidence(l)]});
 for(const l of lines){
  if(!allowed(l))continue;
  const m=stripEnd(l.body).match(/^(?:maybe include|include|require|support|enable) (.+)$/i);
  if(!m)continue;
  const n=normalize(m[1]);
  if(named.test(n)&&!invalidName.test(n)&&!/^(?:it|this feature|that feature)$/i.test(n)&&!declarations.has(n))declarations.set(n,l);
 }
 if(declarations.size>MAX_NAMES)throw Error('Too many requirements');
 for(const l of lines){
  if(!allowed(l)||uncertain.test(l.body))continue;
  const m=stripEnd(l.body).match(/^(.+?) is also called (.+)$/i);
  if(!m)continue;
  const a=normalize(m[1]),b=normalize(m[2]),d=declarations.get(a);
  if(!d||d.span[0]>=l.span[0]||!named.test(b)||invalidName.test(b))continue;
  if(!aliases.has(b))aliases.set(b,[]);
  aliases.get(b).push({name:a,line:l});
 }
 function resolve(raw,l){
  const n=normalize(raw),direct=declarations.get(n),a=aliases.get(n)||[];
  if(a.length&&(direct||new Set(a.map(x=>x.name)).size!==1))return null;
  if(direct&&direct.span[0]<l.span[0])return {name:n,context:[],declaration:direct};
  if(!a.length)return null;
  const prior=a.filter(x=>x.line.span[0]<l.span[0]);
  if(!prior.length)return null;
  return {name:prior[0].name,context:prior.map(x=>x.line),declaration:declarations.get(prior[0].name)};
 }
 function parseExpression(text,l,from){
  // Parentheses carry grouping. Without them, mixed conjunction/disjunction
  // is ambiguous; reject instead of imposing language-specific precedence.
  const tokens=normalize(stripEnd(text)).split(/(\(|\)|\band\b|\bor\b)/i).map(x=>x.trim()).filter(Boolean);
  let i=0,leaves=0;const context=[],endpoints=[];
  function term(depth){
   if(depth>MAX_DEPTH||i>=tokens.length)throw Error('Expression limit or missing term');
   if(tokens[i]==='('){i++;const e=sequence(depth+1);if(tokens[i++]!==')')throw Error('Unbalanced grouping');return e;}
   const raw=tokens[i++];
   if(['and','or',')'].includes(raw))throw Error('Missing operand');
   const m=raw.match(/^(.+?)\s+(?:(?:is|are) (approved|included|complete|completed)|(?:must )?(finish|finishes|be complete|be completed|be approved|be included|arrive|arrives|succeed|succeeds))$/i);
   const n=resolve(m?m[1]:raw,l);
   if(!n||n.name===from||++leaves>MAX_LEAVES)throw Error('Unresolved or self-referential prerequisite');
   const qualifier=m?(m[2]||m[3]).toLowerCase():'';
   const condition=qualifier.includes('approved')?'approved':qualifier.includes('included')?'included':'required';
   context.push(...n.context);endpoints.push(n.declaration);
   return {kind:'leaf',name:n.name,condition};
  }
  function sequence(depth){
   const children=[term(depth)];let kind=null;
   while(i<tokens.length&&tokens[i]!==')'){
    const op=tokens[i++];
    if(!['and','or'].includes(op)||kind&&kind!==op)throw Error('Ambiguous or unsupported operator sequence');
    kind=op;children.push(term(depth));
   }
   return kind?canonical(kind,children):children[0];
  }
  // Accept a sentence-final common condition only for a simple unparenthesized
  // set. It applies to every leaf, never just the final named item.
  let allCondition=null;
  const common=text.match(/^(.+?) (?:are|is) (approved|included|complete|completed)[.!]?$/i);
  if(common&&/\b(?:and|or)\b/i.test(common[1])&&!/[()]/.test(common[1])&&!/\b(?:approved|included|complete|completed)\b/i.test(common[1])){
   // A singular "is approved" after a list is ambiguous; do not distribute it.
   if(/\bare\b/i.test(text)){allCondition=common[2].toLowerCase()==='approved'?'approved':common[2].toLowerCase()==='included'?'included':'required';}
  }
  const expression=sequence(0);
  if(i!==tokens.length)throw Error('Unexpected closing parenthesis');
  function qualify(x){return x.kind==='leaf'?{...x,condition:allCondition}:canonical(x.kind,x.children.map(qualify));}
  return {expression:allCondition?qualify(expression):expression,context,endpoints};
 }
 let topic=null;
 for(const l of lines){
  const previous=topic;topic=null;
  if(!allowed(l)||uncertain.test(l.body))continue;
  const text=stripEnd(l.body);
  const t=text.match(/^Discussing (.+)$/i);
  if(t){const n=resolve(t[1],l);if(n)topic={...n,line:l,speaker:l.speaker};continue;}
  const denied=text.match(/^(.+?) (?:does not depend on|does not require|do not depend on|do not require) (.+)$/i);
  const forward=text.match(/^(.+?) (?:depends on|requires|is contingent on|must wait (?:for|until)|cannot proceed without|is held up until|is blocked until|only if|is (?:allowed|permitted) only (?:after|when)|can (?:start|open|begin|go out) only after) (.+)$/i);
  const reverse=text.match(/^(.+?) (?:must finish before|must be completed before|is a prerequisite for) (.+)$/i);
  const leading=text.match(/^Before (.+?) can (?:start|begin|open|go out), (.+?) must (?:finish|be completed)$/i);
  if(!denied&&!forward&&!reverse&&!leading)continue;
  const hit=denied||leading||forward||reverse;
  const reverseMatch=!denied&&!leading&&!forward&&reverse;
  const target=reverseMatch?hit[2].replace(/\s+(?:starts|opens|begins|can start|can begin)$/i,''):hit[1];
  let rhs=reverseMatch?hit[1]:hit[2];
  // "Either" and "both" qualify the whole expression, not a leaf.
  const marker=rhs.match(/^(either|both)\s+/i)?.[1].toLowerCase();
  rhs=rhs.replace(/^(?:either|both)\s+/i,'');
  let from,context=[];
  if(/^it$/i.test(target)){
   if(previous&&previous.speaker&&previous.speaker===l.speaker&&/^\r?\n$/.test(source.slice(previous.line.span[1],l.span[0]))){from=previous;context.push(previous.line);}
  }else from=resolve(target,l);
  if(!from){review(l,'Unresolved dependent identity or indirect reference');continue;}
  try{
   const p=parseExpression(rhs,l,from.name);
   if(marker&&p.expression.kind!==(marker==='either'?'or':'and'))throw Error('Grouping marker conflicts with expression');
   const k=JSON.stringify([from.name,exprKey(p.expression)]);
   const entry={from:from.name,expression:p.expression,expressionKey:exprKey(p.expression),evidence:uniqueEvidence([l,...context,...from.context,...p.context].map(evidence)),endpointEvidence:uniqueEvidence([from.declaration,...p.endpoints].map(evidence)),status:'review-candidate'};
   if(!claims.has(k))claims.set(k,{positive:[],negative:[]});
   claims.get(k)[denied?'negative':'positive'].push(entry);
  }catch(e){review(l,e.message);}
 }
 const accepted=[],conflicts=[],denials=[];
 for(const {positive,negative} of claims.values()){
  const entries=[...positive,...negative],entry=entries[0];
  const merged={...entry,evidence:uniqueEvidence(entries.flatMap(e=>e.evidence)),endpointEvidence:uniqueEvidence(entries.flatMap(e=>e.endpointEvidence))};
  if(positive.length&&negative.length)conflicts.push({...merged,status:'relationship-conflict',positiveEvidence:uniqueEvidence(positive.flatMap(e=>e.evidence)),negativeEvidence:uniqueEvidence(negative.flatMap(e=>e.evidence))});
  else if(positive.length)accepted.push(merged);
  else denials.push({...merged,status:'negative-evidence'});
 }
 return {accepted,conflicts,denials,reviews,approvalAutomation:'locked'};
}
module.exports=Object.freeze({extractSemanticDependencies});
