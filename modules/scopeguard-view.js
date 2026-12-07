'use strict';
(function(root){
 let panel,ui,epoch=0;
 const labels={'unresolved-conflict':'Potential conflict','dependency-impact':'Potential dependency impact','identity-review':'Unresolved identity','scope-expansion':'Potential scope expansion','scope-removal':'Proposed removal','scope-modification':'Proposed modification','baseline-missing':'Missing reviewed baseline','dependency-review':'Dependency review','open-decision':'Open decision','assumption-review':'Unverified assumption','interpretation-review':'Interpretation review','coverage-gap':'Manual coverage review'};
 const el=(tag,text,cls)=>ui.element(tag,text,cls);
 function button(text,id){const b=el('button',text);b.type='button';if(id)b.id=id;return b;}
 function mount(helpers){
  ui=helpers;
  const b=button('ScopeGuard','tab-scopeguard');b.dataset.tab='scopeguard';b.setAttribute('role','tab');b.setAttribute('aria-controls','scopeguard');b.setAttribute('aria-selected','false');b.tabIndex=-1;document.getElementById('tab-scopedna').after(b);
  panel=el('div',undefined,'tab');panel.id='scopeguard';panel.hidden=true;panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby',b.id);document.getElementById('scopedna').after(panel);
 }
 function refresh(){
  const token=++epoch;if(!panel)return;
  panel.replaceChildren();if(panel.hidden)return;
  const r=ui.getResult(),project=ui.getProject(),context=ui.getReviewContext();
  panel.append(el('h3','ScopeGuard - Scope risk review','section-title'));
  const lock=el('p','Automated approval locked. Independent human acceptance remains outstanding. Findings are advisory, not approval or calibrated severity.','small');lock.id='sg-lock';panel.append(lock);
  const status=el('p',undefined,'small');status.id='sg-status';status.setAttribute('role','status');
  if(!r||!project||r.extractionMode==='review-only'){status.textContent='Risk assessment unavailable without a verified analysis.';panel.append(status);return;}
  if(!context){status.textContent='Reviewed history unavailable or awaiting validation. Open ScopeDNA to review or retry validation.';panel.append(status);return;}
  const base=context.history.at(-1),fingerprint=base?.fingerprint??null;
  const settings=JSON.stringify({completeRevision:context.completeRevision,matches:context.matches});
  const current=()=>{const c=ui.getReviewContext();return epoch===token&&!panel.hidden&&ui.getResult()===r&&ui.getProject()===project&&!ui.isBusy()&&ui.getSource()===r.source&&c&&c.history===context.history&&JSON.stringify({completeRevision:c.completeRevision,matches:c.matches})===settings;};
  const overview=el('p',base?'Reviewed revision '+base.revision+' | '+(context.completeRevision?'Complete replacement':'Partial revision')+' | Explicit mappings: '+context.matches.length:'No reviewed baseline. Review gaps only; no comparative expansion claim.','small');overview.id='sg-context';
  const go=button('Review comparison settings in ScopeDNA');go.onclick=()=>ui.openScopeDNA();
  const run=button('Assess scope risks','sg-assess');const output=el('div');output.id='sg-findings';panel.append(overview,go,run,status,output);
  run.disabled=!current();
  if(run.disabled)status.textContent='Analyze the current request before assessing risks.';
  function renderReport(data){
   output.replaceChildren();
   if(document.body.dataset.guidedView==='guided'){
    const head=el('div',undefined,'guided-result-head'),text=el('div');
    const icon=el('span','\u2713','guided-result-icon');icon.setAttribute('aria-hidden','true');
    text.append(el('h2','Review prepared'),el('p','Advisory findings are ready for human review. Automated approval remains locked.'));head.append(icon,text);output.append(head);
    const stats=el('div',undefined,'stats');
    for(const [value,label,kind] of [[r.confirmed.length,'Stated candidates','confirmed'],[r.unclear.length+r.missing.length,'Open decisions','unclear'],[data.risks.filter(x=>x.kind==='scope-expansion').length,'Expansion findings','missing']]){
     const stat=el('div',undefined,'stat');stat.dataset.stat=kind;stat.append(el('b',String(value)),el('span',label));stats.append(stat);
    }
    output.append(stats);
   }

   const summary=el('p',data.risks.length+' findings shown; '+data.omitted+' omitted. ClientTwin omitted: '+data.coverage.clientTwinOmitted+'; AmbiguityLab omitted: '+data.coverage.ambiguityLabOmitted+'; manual review decisions: '+data.coverage.clientTwinManualReview+'.','small');summary.id='sg-summary';output.append(summary);
   const download=button('Export advisory review (.json)','sg-export');
   download.onclick=()=>{
    if(!current())return;
    const report={status:'advisory',approvalAutomation:'locked',humanReviewRequired:true,source:r.source,draft:document.getElementById('draft').value,assessment:data};
    const url=URL.createObjectURL(new Blob([JSON.stringify(report,null,2)+'\n'],{type:'application/json;charset=utf-8'}));
    const a=el('a');a.href=url;a.download='unfog-scope-review.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
   };
   output.append(download);

   const graph=data.dependencyGraph;
   if(graph&&(graph.nodes.length||graph.limited)){
    const section=el('section',undefined,'record');section.id='sg-dependency-graph';
    section.append(el('h3','Dependency candidates','section-title'),el('p','Eligibility is advisory, not client approval.','small'));
    if(graph.limited)section.append(el('p','Graph limit reached: review relationships manually.','small'));
    for(const node of graph.nodes){const row=el('div',undefined,'quote');row.dataset.sgNode=node.name;row.dataset.sgState=node.state;row.append(el('strong',node.name+' | '+node.state));section.append(row);}
    for(const edge of graph.edges){const row=el('div',undefined,'quote');row.dataset.sgGraphEdge='';row.append(el('span',edge.from+' depends on '+edge.to+(edge.condition?' ('+edge.condition+')':'')),el('p',edge.evidence.text));const jump=button('View dependency source');jump.onclick=()=>{if(current())ui.showSource(edge.evidence.span);};row.append(jump);section.append(row);}
    for(const cycle of graph.cycles)section.append(el('p','Circular dependency: '+cycle.nodes.join(' / '),'small'));
    for(const review of graph.authorityReviews){const row=el('div',undefined,'quote');row.dataset.sgAuthority=review.name;row.append(el('strong','Authority review: '+review.name));for(const claim of review.claims)row.append(el('p',claim.role+' | '+claim.disposition));section.append(row);}
    output.append(section);
   }

   if(!data.risks.length)output.append(el('p','No supported findings detected. Review the entire source; this is not clearance.','small'));
   const guided=document.body.dataset.guidedView==='guided';
   const riskList=guided?el('div',undefined,'guided-risk-list'):output;
   if(guided&&data.risks.length){output.append(el('h3','ScopeGuard findings','section-title'),riskList);}
   for(const [index,risk] of data.risks.entries()){
    const card=el('article',undefined,'record');card.dataset.sgKind=risk.kind;card.style.overflowWrap='anywhere';card.style.borderInlineStart='4px solid '+(['unresolved-conflict','dependency-impact'].includes(risk.kind)?'var(--orange)':'var(--blue)');
    const title=el('strong',(index+1)+'. '+(labels[risk.kind]||risk.kind)+' | '+risk.field);
    if(guided){const row=el('div',undefined,'guided-risk-row');row.append(title,el('span','Review required','guided-risk-tag'));card.append(row);}else card.append(title);
    const details=guided?el('details',undefined,'guided-risk-details'):card;
    if(guided)details.append(el('summary','View evidence and review question'));
    if(risk.requirementIds?.length===2&&['dependency-impact','dependency-review'].includes(risk.kind)){
     const edge=el('div');edge.dataset.sgDependency='';edge.style.display='flex';edge.style.flexWrap='wrap';edge.style.gap='8px';
     for(const [id,title] of [[risk.requirementIds[0],'Dependent'],[risk.requirementIds[1],'Prerequisite']]){
      if(title==='Prerequisite')edge.append(el('span','depends on \u2192'));
      const requirement=base?.requirements.find(x=>x.id===id);
      edge.append(el('span',title+' '+id+(requirement?' | '+requirement.evidence:''),'quote'));
     }
     details.append(edge,el('p','Candidate relationship; verify the effect before accepting any change.','small'));
    }
    const pair=el('div');pair.style.display='grid';pair.style.gridTemplateColumns='repeat(auto-fit,minmax(min(100%,180px),1fr))';pair.style.gap='8px';
    for(const [source,title] of [['baseline','Reviewed baseline evidence'],['current','Current request evidence']]){
     const col=el('div',undefined,'quote');col.append(el('strong',title));const links=risk.evidence.filter(e=>e.source===source);
     if(!links.length)col.append(el('p','No linked evidence for this side.','small'));
     for(const link of links){
      const quote=el('p',link.text);quote.dataset.sgEvidence=source;col.append(quote);
      const jump=button(source==='current'?'View current source':'View baseline source');
      jump.onclick=()=>{
       if(!current())return;
       if(source==='current'){ui.showSource(link.span);return;}
       const prev=col.querySelector('[data-sg-baseline-preview]');if(prev)prev.remove();
       const preview=el('div',undefined,'quote');preview.dataset.sgBaselinePreview='';preview.style.whiteSpace='pre-wrap';const [start,end]=link.span;
       preview.append(document.createTextNode(base.source.slice(0,start)),el('mark',base.source.slice(start,end)),document.createTextNode(base.source.slice(end)));col.append(preview);
      };col.append(jump);
     }
     pair.append(col);
    }
    if(guided){
     const currentEvidence=risk.evidence.find(e=>e.source==='current');
     card.append(el('p',currentEvidence?currentEvidence.text:risk.question,'small'),details);
    }
    details.append(pair);
    if(risk.alternatives)for(const a of risk.alternatives)details.append(el('p','Hypothetical: '+a.label,'small'));
    const q=el('p',risk.question);q.dataset.sgQuestion='';details.append(q);
    const cp=button('Copy question');cp.onclick=()=>{if(current())ui.copy(risk.question);};
    const answer=button('Enter client answer');answer.onclick=()=>{if(current()){if(typeof revealGuidedSource==='function')revealGuidedSource();const input=document.getElementById('answer');input.focus();input.scrollIntoView({block:'center'});}};
    details.append(cp,answer);riskList.append(card);
   }
  }
  run.onclick=async()=>{
   if(!current()||run.disabled)return;run.disabled=true;output.replaceChildren();status.textContent='Assessing current reviewed scope...';
   try{
    const brief={source:r.source,extractionMode:r.extractionMode,records:[...r.confirmed,...r.unclear,...r.missing]};
    const res=await fetch('/api/scopeguard',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'assess',brief,options:{projectId:project.id,history:context.history,completeRevision:context.completeRevision,matches:context.matches}}),signal:AbortSignal.timeout(15000)});
    if(!res.ok)throw Error('Risk assessment unavailable or local server rejected the request.');
    const data=await res.json();if(!current())return;
    if(data.status!=='advisory'||data.approvalAutomation!=='locked'||data.projectId!==project.id||data.baselineFingerprint!==fingerprint||data.completeRevision!==context.completeRevision)throw Error('Risk assessment unavailable.');
    for(const risk of data.risks)for(const e of risk.evidence){const source=e.source==='baseline'?base?.source:e.source==='current'?r.source:null;if(typeof source!=='string'||!Array.isArray(e.span)||e.span.length!==2||!e.span.every(Number.isInteger)||e.span[0]<0||e.span[1]>source.length||e.span[1]<=e.span[0]||source.slice(...e.span)!==e.text)throw Error('Invalid risk evidence.');}
    const graph=data.dependencyGraph;
    if(!graph||!Array.isArray(graph.nodes)||graph.nodes.length>128||!Array.isArray(graph.edges)||graph.edges.length>256||!Array.isArray(graph.cycles)||!Array.isArray(graph.authorityReviews))throw Error('Invalid dependency graph.');
    const names=new Set(graph.nodes.map(n=>n.name));
    if(names.size!==graph.nodes.length||graph.nodes.some(n=>typeof n.name!=='string'||!['eligible','unresolved','excluded','conflict','authority-review','cycle','blocked','relationship-conflict'].includes(n.state)))throw Error('Invalid dependency nodes.');
    for(const edge of graph.edges){const e=edge.evidence;if(!names.has(edge.from)||!names.has(edge.to)||!e||!Array.isArray(e.span)||e.span.length!==2||!e.span.every(Number.isInteger)||e.span[0]<0||e.span[1]>r.source.length||e.span[1]<=e.span[0]||r.source.slice(...e.span)!==e.text)throw Error('Invalid dependency evidence.');}
    renderReport(data);status.textContent='Risk assessment ready. Human review required.';
   }catch(e){if(current()){output.replaceChildren();status.textContent=e.message;}}
   finally{if(current())run.disabled=false;}
  };
 }
 root.ScopeGuardView=Object.freeze({mount,refresh});
})(globalThis);
