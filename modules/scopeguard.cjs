'use strict';
// Deterministic advisory only. No approval, authentication, persistence or network.
const {simulate}=require('./clienttwin.cjs');
const {analyzeDependencies}=require('./dependency-graph.cjs');
const {inspect}=require('./ambiguitylab.cjs');
const {compare,validateHistory}=require('./scopedna.cjs');
const freeze=o=>{if(o&&typeof o==='object'){for(const v of Object.values(o))freeze(v);Object.freeze(o);}return o;};
const evidence=(source,text,span)=>({source,text,span:[...span]});
const rec=(source,r)=>r?.span?[evidence(source,r.evidence,r.span)]:[];
const priority={ 'unresolved-conflict':0,'dependency-impact':1,'identity-review':2,'scope-expansion':3,'scope-removal':3,'scope-modification':3,'baseline-missing':4,'dependency-review':5,'open-decision':6,'assumption-review':6,'interpretation-review':6,'coverage-gap':7 };
function assess(brief,{projectId,history=[],completeRevision=false,matches=[],limit=32}={}){
 if(typeof projectId!=='string'||!projectId.trim()||projectId.length>200)throw Error('Invalid project');
 if(!Number.isInteger(limit)||limit<1||limit>64)throw Error('Invalid risk limit');
 if(typeof completeRevision!=='boolean'||!Array.isArray(matches))throw Error('Invalid comparison options');
 if(!Array.isArray(brief?.records)||brief.records.length>1000)throw Error('Invalid compiler records or limit');
 const checked=validateHistory(structuredClone(history),projectId),base=checked.at(-1);
 // Both modules validate source offsets and record identities. Recompute rather than trust external findings.
 const twin=simulate(brief,{limit:24}),ambiguity=inspect(brief,{limit:32});
 const risks=[],seen=new Set();
 const dependencyGraph=brief.extractionMode==='review-only'?{nodes:[],edges:[],cycles:[],authorityReviews:[],limited:false}:analyzeDependencies(brief);
 function add(kind,field,question,ev=[],extra={}){
  const k=JSON.stringify([kind,field,ev.map(e=>[e.source,e.span]),extra.requirementIds,extra.recordId]);
  if(seen.has(k))return;seen.add(k);
  risks.push({kind,field,status:'advisory',question,evidence:ev,...extra});
 }
 function finish(status){
  risks.sort((a,b)=>priority[a.kind]-priority[b.kind]);
  return freeze({status,projectId,baselineFingerprint:base?.fingerprint??null,completeRevision,approvalAutomation:'locked',dependencyGraph,method:'bounded-deterministic-advisory',risks:risks.slice(0,limit).map((r,i)=>({id:'G'+(i+1),...r})),omitted:Math.max(0,risks.length-limit),coverage:{clientTwinOmitted:twin.omitted,ambiguityLabOmitted:ambiguity.omitted,clientTwinManualReview:twin.manualReviewCount}});
 }
 if(brief.extractionMode==='review-only')return finish('unavailable');
 for(const f of ambiguity.findings){
  const kind=f.kind==='potential-conflict'?'unresolved-conflict':f.kind==='unverified-assumption'?'assumption-review':'interpretation-review';
  add(kind,f.field,f.question,f.evidence.map(e=>evidence('current',e.text,e.span)),{findingId:f.id});
 }
 for(const d of twin.decisions){
  add('open-decision',d.field,d.question,d.span?[evidence('current',d.evidence,d.span)]:[],{recordId:d.recordId,alternatives:d.alternatives.map(a=>({...a}))});
 }
 // Graph findings are separate from reviewed-baseline comparisons.
 if(dependencyGraph.limited)add('coverage-gap','Dependencies','Dependency graph exceeds bounded analysis limits; review all relationships manually.');
 for(const r of dependencyGraph.referenceReviews||[])add('dependency-review','Dependencies',r.reason,[evidence('current',r.evidence.text,r.evidence.span)]);
 for(const r of dependencyGraph.relationshipConflicts||[])add('unresolved-conflict','Dependencies','Resolve the contradictory prerequisite statements for '+r.from+'.',r.evidence.map(e=>evidence('current',e.text,e.span)));
 for(const cycle of dependencyGraph.cycles)add('dependency-review','Dependencies','Circular dependency: '+cycle.nodes.join(' / ')+'. Review and break the cycle before activation.',cycle.evidence.map(e=>evidence('current',e.text,e.span)));
 for(const n of dependencyGraph.nodes.filter(n=>n.state==='blocked')){
  const links=dependencyGraph.edges.filter(e=>e.from===n.name);
  add('dependency-review','Dependencies','Defer '+n.name+' until its prerequisite chain is resolved.',links.map(e=>evidence('current',e.evidence.text,e.evidence.span)));
 }
 for(const a of dependencyGraph.authorityReviews)add('dependency-review','Authority','Verify decision authority for '+a.name+'; speaker claims do not authenticate approval.',[...a.rules,...a.claims].map(x=>evidence('current',x.evidence.text,x.evidence.span)));
 if(!base){
  if(matches.length)throw Error('Identity matches require a baseline');
  add('baseline-missing','Reviewed baseline','Which requirements have been explicitly reviewed? Without a baseline, scope expansion cannot be assessed.');
 }else{
  const diff=compare(base,brief,{projectId,completeRevision,matches});
  for(const [collection,kind,question] of [
   ['additions','scope-expansion','Is this proposed addition explicitly reviewed, and what schedule or cost changes follow?'],
   ['removals','scope-removal','Is this requirement intentionally withdrawn from the complete revised scope?'],
   ['modifications','scope-modification','Does the reviewer accept this proposed change and its impact?'],
   ['unresolved','identity-review','Can the reviewer resolve this requirement identity or clarify the incomplete revision?']]){
   for(const x of diff[collection])add(kind,x.after?.field||x.before.field,question,[...rec('baseline',x.before),...rec('current',x.after)],{requirementIds:x.requirementId?[x.requirementId]:[],...(x.after?{recordId:x.after.recordId}:{})});
  }
  // Reconstruct only the reviewed records to recover explicit old dependency candidates.
  // This is not an assertion that a dependency was independently approved.
  const reviewedBrief={source:base.source,extractionMode:'rules',records:base.requirements.map(r=>({id:r.recordId,field:r.field,status:'confirmed',evidence:r.evidence,span:[...r.span]}))};
  const oldEdges=compare(base,reviewedBrief,{projectId,completeRevision:true}).dependencies;
  const changed=new Map([...diff.removals,...diff.modifications].map(x=>[x.requirementId,x]));
  const removed=new Set(diff.removals.map(x=>x.requirementId));
  const oldById=new Map(base.requirements.map(r=>[r.id,r]));
  for(const e of oldEdges){
   if(!changed.has(e.to)||removed.has(e.from))continue;
   const x=changed.get(e.to);
   add('dependency-impact','Dependencies','Does the dependent requirement still work after the prerequisite change? Verify the original relationship before accepting scope.',[evidence('baseline',e.evidence,e.span),...rec('baseline',oldById.get(e.from)),...rec('baseline',x.before),...rec('current',x.after)],{requirementIds:[e.from,e.to]});
  }
  for(const e of diff.dependencies){
   if(!oldEdges.some(x=>x.from===e.from&&x.to===e.to))
    add('dependency-review','Dependencies','Should this newly stated dependency be reviewed and recorded?',[evidence('current',e.evidence,e.span)],{requirementIds:[e.from,e.to]});
  }
 }
 if(twin.omitted||ambiguity.omitted||twin.manualReviewCount)
  add('coverage-gap','Manual review','Some decisions are outside bounded advisory coverage or omitted by display limits. Review the full source.');
 return finish('advisory');
}
module.exports=Object.freeze({assess});
