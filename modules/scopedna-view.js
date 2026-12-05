'use strict';
// Local-only presentation. History follows workspace opt-in storage, never imported/exported review approvals.
(function(root){
 let panel,ui,generation=0;
 const verified=new WeakMap();let invalidateRequest=()=>{},reviewContext=()=>null;
 function mount(helpers){
  ui=helpers;
  const button=ui.element('button','ScopeDNA');button.id='tab-scopedna';button.type='button';button.dataset.tab='scopedna';button.setAttribute('role','tab');button.setAttribute('aria-controls','scopedna');button.setAttribute('aria-selected','false');button.tabIndex=-1;
  document.getElementById('tab-ambiguitylab').after(button);
  panel=ui.element('div',undefined,'tab');panel.id='scopedna';panel.hidden=true;panel.setAttribute('role','tabpanel');panel.setAttribute('aria-labelledby',button.id);document.getElementById('ambiguitylab').after(panel);
 }
 const el=(tag,text,cls)=>ui.element(tag,text,cls);
 function button(text,id){const b=el('button',text);b.type='button';if(id)b.id=id;return b;}
 function checkbox(text,id){const label=el('label',undefined,'checkrow'),input=el('input');input.type='checkbox';if(id)input.id=id;label.append(input,el('span',text));return {label,input};}
 async function call(action,body){
  const res=await fetch('/api/scopedna',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,...body}),signal:AbortSignal.timeout(15000)});
  if(!res.ok)throw Error('ScopeDNA request rejected or local server unavailable.');
  return res.json();
 }
 function render(r,project){
  if(!panel)return;
  const epoch=++generation;invalidateRequest=()=>{};reviewContext=()=>null;root.ScopeGuardView?.refresh();
  panel.replaceChildren(el('h3','ScopeDNA - Reviewed scope and revisions','section-title'),el('p','Reviewed baselines stay in this session unless workspace storage is enabled. Histories are not exported or imported. Comparisons propose changes; they never approve them. Save only requirements you have explicitly reviewed with the client. Reviewer name is self-declared, not authenticated.','small'));
  if(!r||!project)return;
  const sameView=()=>generation===epoch&&ui.getProject()===project&&ui.getResult()===r;
  const history=project.sdHistory||[];
  if(project.sdHistoryInvalid){panel.append(el('p','Baseline history is invalid. Review the source; reset this project to remove invalid history.','small'));return;}
  if(history.length&&verified.get(project)!==history){
   const notice=el('p','Validating saved baseline history...','small');panel.append(notice);
   const retry=button('Retry history validation');
   call('history',{history,projectId:project.id}).then(valid=>{
    if(!sameView()||project.sdHistory!==history)return;
    project.sdHistory=valid;verified.set(project,valid);render(r,project);
   }).catch(()=>{if(sameView()){notice.textContent='Saved history could not be verified. No comparison or approval is available.';retry.onclick=()=>{if(sameView())render(r,project);};panel.append(retry);}});
   return;
  }
  const base=history.at(-1);
  const baseline=el('section',undefined,'record');baseline.id='sd-baseline';
  baseline.append(el('h3',base?'Revision '+base.revision+' - Reviewed baseline':'No reviewed baseline'));
  if(base){
   baseline.append(el('p','Reviewed by '+base.reviewedBy+' at '+base.reviewedAt,'small'));
   for(const item of base.requirements){const row=el('p',item.id+' | '+item.field+' | '+item.evidence,'quote');row.dataset.sdBaselineId=item.id;baseline.append(row);}
  }
  panel.append(baseline);
  if(history.length){
   const section=el('section',undefined,'record');section.append(el('h3','Reviewed revision history'));
   const detail=el('div');detail.id='sd-history-detail';
   for(const entry of history){const b=button('Revision '+entry.revision);b.dataset.sdHistoryRevision=String(entry.revision);b.onclick=()=>{if(!sameView())return;detail.replaceChildren(el('p','Historical review by '+entry.reviewedBy+' at '+entry.reviewedAt,'small'),...entry.requirements.map(x=>el('p',x.id+' | '+x.field+' | '+x.evidence,'quote')));};section.append(b);}
   section.append(detail);panel.append(section);
  }
  if(r.extractionMode==='review-only'){panel.append(el('p','Comparison unavailable in review-only mode. The existing baseline is unchanged.','small'));return;}
  const snapshot={source:r.source,extractionMode:r.extractionMode,records:[...r.confirmed,...r.unclear,...r.missing]};
  const current=()=>sameView()&&!ui.isBusy()&&ui.getSource()===r.source;
  let pending=false,comparison=null,nonce=0;
  const review=el('section',undefined,'record'),selection=[];
  review.append(el('h3',base?'Review a replacement baseline':'Create a reviewed baseline'),el('p','Select only reviewed requirements from the last analyzed source. Unselected requirements will not be part of the new baseline.','small'));
  for(const item of r.confirmed){
   const c=checkbox(item.field+' | '+item.evidence);c.label.dataset.sdCandidate=item.id;review.append(c.label);selection.push({input:c.input,id:item.id});
  }
  const reviewer=el('input');reviewer.id='sd-reviewer';reviewer.type='text';reviewer.maxLength=200;const rl=el('label','Reviewer name');rl.htmlFor=reviewer.id;review.append(rl,reviewer);
  const attest=checkbox('I explicitly reviewed the selected requirements with the client.','sd-attest');review.append(attest.label);
  const save=button(base?'Advance reviewed baseline':'Save reviewed baseline','sd-save');review.append(save);
  const status=el('p',undefined,'small');status.setAttribute('role','status');status.id='sd-status';
  const changes=el('section',undefined,'record');changes.append(el('h3','Revision comparison'));
  const complete=checkbox('This revised request replaces the entire scope (not a partial clarification).','sd-complete');
  const compare=button('Compare revision','sd-compare'),output=el('div');
  const mapping=el('div');const mappingInputs=[];
  if(base){
   mapping.append(el('h3','Explicit identity mapping'),el('p','Link rewritten candidates to their previous identity only when you have verified they mean the same requirement. Exact matches are handled automatically.','small'));
   const exactOld=new Set(base.requirements.filter(a=>r.confirmed.some(b=>b.field===a.field&&b.evidence===a.evidence)).map(a=>a.id));
   const exactNew=new Set(r.confirmed.filter(b=>base.requirements.some(a=>a.field===b.field&&a.evidence===b.evidence)).map(b=>b.id));
   for(const a of base.requirements.filter(x=>!exactOld.has(x.id))){
    const choices=r.confirmed.filter(b=>b.field===a.field&&!exactNew.has(b.id));if(!choices.length)continue;
    const label=el('label',a.id+' | '+a.evidence,'small'),sel=el('select');
    sel.id='sd-match-'+a.id;label.htmlFor=sel.id;sel.dataset.sdMatch=a.id;
    const none=el('option','No explicit mapping');none.value='';sel.append(none);
    for(const b of choices){const opt=el('option',b.field+' | '+b.evidence);opt.value=b.id;sel.append(opt);}
    mapping.append(label,sel);mappingInputs.push(sel);
   }
  }
  changes.append(complete.label,mapping,compare,output);
  const matches=()=>mappingInputs.filter(x=>x.value).map(x=>({requirementId:x.dataset.sdMatch,recordId:x.value}));
  const uniqueMatches=()=>new Set(matches().map(x=>x.recordId)).size===matches().length;
  reviewContext=()=>sameView()&&uniqueMatches()?{history,completeRevision:!!base&&complete.input.checked,matches:matches()}:null;
  function invalidate(){nonce++;comparison=null;output.replaceChildren();attest.input.checked=false;sync();root.ScopeGuardView?.refresh();}
  let lastSource=r.source;
  invalidateRequest=()=>{if(!sameView()||ui.getSource()===lastSource)return;lastSource=ui.getSource();invalidate();status.textContent=ui.getSource()===r.source?'Recompare before advancing.':'Request changed. Analyze before comparing or reviewing.';};
  for(const x of mappingInputs)x.onchange=invalidate;
  if(base)panel.append(changes);
  panel.append(review,status);
  const canAdvance=()=>!base||(complete.input.checked&&comparison?.status==='advisory'&&comparison.completeRevision&&comparison.unresolved.length===0);
  function sync(){
   const stale=ui.getSource()!==r.source;
   save.disabled=pending||stale||history.length>=20||!uniqueMatches()||!selection.some(c=>c.input.checked)||!reviewer.value.trim()||!attest.input.checked||!canAdvance();
   compare.disabled=pending||stale||!uniqueMatches();
   for(const x of mappingInputs)x.disabled=pending;
   for(const c of selection)c.input.disabled=pending;reviewer.disabled=pending;attest.input.disabled=pending;
  }
  for(const c of selection)c.input.onchange=sync;
  reviewer.oninput=sync;attest.input.onchange=sync;
  complete.input.onchange=invalidate;
  const labels={unchanged:'Unchanged',additions:'Proposed addition',removals:'Proposed removal',modifications:'Proposed modification',unresolved:'Unresolved identity',dependencies:'Proposed dependency'};
  const colors={unchanged:'var(--muted)',additions:'var(--green)',removals:'var(--orange)',modifications:'var(--blue)',unresolved:'var(--amber)',dependencies:'var(--blue)'};
  function showComparison(d){
   output.replaceChildren();
   const content=el('div');content.dataset.sdComparison=d.completeRevision?'complete':'partial';
   content.append(el('p',Object.keys(labels).map(k=>labels[k]+': '+d[k].length).join(' | '),'small'));
   const byId=new Map(base.requirements.map(x=>[x.id,x.evidence]));
   for(const k of Object.keys(labels))for(const item of d[k]){
    const card=el('article',undefined,'record');card.dataset.sdChange=k;if(item.requirementId)card.dataset.sdId=item.requirementId;
    card.style.borderInlineStart='4px solid '+colors[k];card.style.overflowWrap='anywhere';
    card.append(el('strong',labels[k]+(item.requirementId?' | '+item.requirementId:'')));
    if(k==='dependencies'){
     const edge=el('div');edge.style.display='flex';edge.style.flexWrap='wrap';edge.style.alignItems='center';edge.style.gap='8px';
     for(const text of [item.from+' | '+byId.get(item.from),'depends on →',item.to+' | '+byId.get(item.to)])edge.append(el('span',text,'quote'));
     card.append(edge,el('p',item.evidence,'quote'));
    }else{
     const pair=el('div');pair.style.display='grid';pair.style.gridTemplateColumns='repeat(auto-fit,minmax(min(100%,180px),1fr))';pair.style.gap='8px';
     for(const [heading,record] of [['Reviewed baseline',item.before],['Revised candidate',item.after]]){
      const col=el('div',undefined,'quote');col.append(el('strong',heading),el('p',record?record.field+' | '+record.evidence:'Not present'));pair.append(col);
     }
     card.append(pair);if(item.reason)card.append(el('p',item.reason,'small'));
    }
    const span=k==='dependencies'?item.span:item.after?.span;
    if(span){const jump=button('View revised source');jump.onclick=()=>{if(current())ui.showSource(span);};card.append(jump);}
    content.append(card);
   }
   if(!Object.keys(labels).some(k=>d[k].length))content.append(el('p','No supported changes detected. Review the source manually.','small'));
   output.append(content);
  }
  compare.onclick=async()=>{
   if(!base||!current()||pending)return;
   const full=complete.input.checked,token=++nonce,chosen=matches();
   pending=true;comparison=null;output.replaceChildren();status.textContent='Comparing reviewed scope...';complete.input.disabled=true;sync();
   try{
    const d=await call('compare',{baseline:base,brief:snapshot,options:{projectId:project.id,completeRevision:full,matches:chosen}});
    if(!current()||token!==nonce)return;
    if(d.status!=='advisory'||d.baselineFingerprint!==base.fingerprint)throw Error('Comparison unavailable.');
    comparison=d;showComparison(d);status.textContent='Comparison ready. Changes are proposals only.';
   }catch(e){if(current())status.textContent=e.message;}
   finally{pending=false;complete.input.disabled=false;sync();}
  };
  save.onclick=async()=>{
   if(!current()||pending||save.disabled)return;
   const reviewedRecordIds=selection.filter(c=>c.input.checked).map(c=>c.id),token=++nonce,chosen=matches();
   if(!confirm(base?'Advance the baseline to the selected reviewed requirements? Unselected requirements will not carry forward.':'Create a baseline from the selected reviewed requirements?'))return;
   pending=true;sync();complete.input.disabled=true;status.textContent='Saving reviewed baseline...';
   try{
    const options={projectId:project.id,reviewedRecordIds,reviewedBy:reviewer.value.trim(),reviewedAt:new Date().toISOString()};
    if(base){options.previous=base;options.matches=chosen;}
    const next=await call('baseline',{brief:snapshot,options});
    if(!current()||token!==nonce)return;
    const nextHistory=[...history,next];if(JSON.stringify(nextHistory).length>400000)throw Error('Baseline history exceeds the size limit; existing history unchanged.');
    project.sdHistory=nextHistory;verified.set(project,nextHistory);render(r,project);ui.saveWorkspace();
   }catch(e){if(current())status.textContent=e.message;}
   finally{pending=false;complete.input.disabled=false;sync();}
  };
  if(history.length>=20)status.textContent='History limit reached; existing history remains available.';
  sync();root.ScopeGuardView?.refresh();queueMicrotask(()=>{if(sameView())sync();});
 }
 function clear(project){if(project){delete project.sdHistory;delete project.sdHistoryInvalid;verified.delete(project);}}
 root.ScopeDNAView=Object.freeze({mount,render,clear,sourceChanged:()=>invalidateRequest(),reviewContext:()=>reviewContext()});
})(globalThis);
