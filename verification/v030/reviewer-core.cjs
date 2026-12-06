/* Offline human-review utilities. No model, network, storage, or automatic labels. */
(function(root){
'use strict';
const FIELDS=Object.freeze(['Objective','Operational constraint','Deliverable','Features','Deadline','Budget','Audience','Content ownership','Acceptance criteria','Design expectations','Delivery timing','Performance expectations','Scope uncertainty','Catalogue scope','Payment provider','Deployment and maintenance','Unclassified statement']);
const nonempty=s=>typeof s==='string'&&s.trim().length>0;
const norm=s=>s.normalize('NFKC').trim().toLowerCase().replace(/\s+/gu,' ');
const overlap=(a,b)=>a[0]<b[1]&&b[0]<a[1];
function makeAnnotation(source,start,end,status,value){
 if(typeof source!=='string'||!Number.isInteger(start)||!Number.isInteger(end)||start<0||end<=start||end>source.length)throw Error('Select a nonempty source span');
 const split=i=>i>0&&i<source.length&&/[\uD800-\uDBFF]/.test(source[i-1])&&/[\uDC00-\uDFFF]/.test(source[i]);
 if(split(start)||split(end))throw Error('Selection splits a surrogate pair');
 const evidence=source.slice(start,end);if(!nonempty(evidence))throw Error('Select meaningful evidence');
 if(status==='forbidden'){if(!nonempty(value))throw Error('A forbidden reason is required');return {span:[start,end],evidence,reason:value.trim()};}
 if(!['confirmed','unclear'].includes(status)||!FIELDS.includes(value))throw Error('Invalid status or field');
 return {span:[start,end],evidence,field:value,status};
}
function checked(source,r,forbidden){if(!r||!Array.isArray(r.span)||r.span.length!==2)throw Error('Invalid annotation');const a=makeAnnotation(source,...r.span,forbidden?'forbidden':r.status,forbidden?r.reason:r.field);if(a.evidence!==r.evidence)throw Error('Source evidence mismatch');return a;}
function addAnnotation(c,r){const f=Object.hasOwn(r,'reason'),a=checked(c.source,r,f),list=f?c.forbidden:c.records;
 if(list.some(x=>x.span[0]===a.span[0]&&x.span[1]===a.span[1]&&(f||x.field===a.field&&x.status===a.status)))throw Error('Duplicate annotation');
 if(f?c.records.some(x=>x.status==='confirmed'&&overlap(x.span,a.span)):a.status==='confirmed'&&c.forbidden.some(x=>overlap(x.span,a.span)))throw Error('Confirmed and forbidden evidence overlap');
 list.push(a);c.completed=false;return a;
}
function complete(c,affirmed){if(affirmed!==true)throw Error('Read and review the entire brief before completing');if(Object.hasOwn(c,'reason')&&!nonempty(c.reason))throw Error('Adjudication reason required');const tmp={source:c.source,records:[],forbidden:[]};for(const r of c.records)addAnnotation(tmp,r);for(const r of c.forbidden)addAnnotation(tmp,r);c.completed=true;return c;}
function exportPacket(p){if(!nonempty(p.reviewer)||!Array.isArray(p.cases)||!p.cases.length||p.cases.some(c=>c.completed!==true))throw Error('Incomplete review packet');if(p.reviewers&&(!Array.isArray(p.reviewers)||p.reviewers.length!==2||p.reviewers.includes(p.reviewer)))throw Error('Distinct adjudicator required');const ids=new Set();for(const c of p.cases){if(!nonempty(c.id)||ids.has(c.id)||!nonempty(c.source)||!Array.isArray(c.records)||!Array.isArray(c.forbidden)||!(/^[a-f0-9]{64}$/).test(c.sourceHash))throw Error('Invalid case');ids.add(c.id);complete(c,true);}return JSON.parse(JSON.stringify(p));}
function validateSourceBatch(m){if(!Array.isArray(m?.cases)||!m.cases.length)throw Error('Nonempty source batch required');const ids=new Set(),texts=new Set(),families=new Map();for(const c of m.cases){if(!nonempty(c.id)||!nonempty(c.source)||c.source.length>12000||!nonempty(c.provenance)||!nonempty(c.family)||!['train','validation','acceptance'].includes(c.split))throw Error('Source identity, family, split and provenance required; maximum 12000 UTF-16 units');if(c.permissionCleared!==true||c.independentlyAuthored!==true)throw Error('Verified authorship and permission declarations required');if(ids.has(c.id)||texts.has(norm(c.source)))throw Error('Duplicate source or ID');ids.add(c.id);texts.add(norm(c.source));const family=norm(c.family);if(families.has(family)&&families.get(family)!==c.split)throw Error('Family leakage');families.set(family,c.split);}return JSON.parse(JSON.stringify(m));}
// Textareas normalize CRLF/CR to LF. Keep an offset boundary map to immutable source.
function sourceView(source){let view='',offsets=[0];for(let i=0;i<source.length;){if(source[i]==='\r'){i+=source[i+1]==='\n'?2:1;view+='\n';}else{view+=source[i++];}offsets.push(i);}return {view,offsets};}
const api={FIELDS,makeAnnotation,addAnnotation,complete,exportPacket,validateSourceBatch,sourceView};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.ReviewerCore=api;
})(typeof globalThis!=='undefined'?globalThis:this);
