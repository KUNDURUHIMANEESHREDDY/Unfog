'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createClauseAdapter}=require('../modules/qwen-clause.cjs');
const {analyze}=require('../engine');
async function run(s,label='Ignore'){
 const a=createClauseAdapter({fetchImpl:async(_,o)=>({ok:true,json:async()=>({message:{content:JSON.stringify(Object.fromEntries(JSON.parse(o.body).format.required.map(k=>[k,label])))}})})});
 const r=analyze(s,(await a.extract(s)).records);assert(r.records.every(x=>!x.span||s.slice(...x.span)===x.evidence));return r;
}
test('structured explicit product and mandatory action survive model abstention without promoting tentative scope',async()=>{
 const s='# Project overview\nCreate a specimen catalogue.\n## Workflow\nThe system must store specimen codes.\nThe portal must export collection records.\nIf validation fails, the system must retain the draft.\nIf funding is approved, add a marketplace.';
 const r=await run(s);
 for(const v of ['Create a specimen catalogue.','The system must store specimen codes.','The portal must export collection records.','If validation fails, the system must retain the draft.'])assert(r.confirmed.some(x=>x.evidence===v),v);
 assert(!r.confirmed.some(x=>x.evidence.includes('marketplace')));
});
test('record correction and exclusive reviewer permission are not project corrections',async()=>{
 const s='# Project overview\nBuild a sample tracker.\n## Review workflow\nThe system must retain the original record when a correction is submitted.\nOnly designated reviewers may approve a proposed correction to a record.\nThe portal must export public ratings.\nCorrection: export public ratings is no longer required.';
 const r=await run(s,'Features');
 assert(r.confirmed.some(x=>x.evidence.includes('retain the original record')));
 assert(r.confirmed.some(x=>x.evidence.startsWith('Only designated reviewers')));
 assert(!r.confirmed.some(x=>x.evidence.includes('public ratings')));
});
test('incumbent descriptions and document-reference instructions are not implementation duties',async()=>{
 const s='# Project brief\nCreate a workshop register.\nThe existing spreadsheet is used by the office to summarize old records.\nThe existing booking register currently stores contact records.\nPlease refer to the tender documents for full details.\nThe system must store approved booking records.';
 const r=await run(s,'Features');
 assert(!r.confirmed.some(x=>/existing spreadsheet|existing booking register|refer to the tender/.test(x.evidence)));
 assert(r.confirmed.some(x=>x.evidence==='The system must store approved booking records.'));
});
test('coordinated procurement product and service packages retain their shared object',async()=>{
 for(const s of ['The objective is to acquire and implement a compliant specimen records system.','This bid solicitation is being issued to satisfy the requirement of the council for cloud-based hosting and maintenance services.','This bid solicitation is being issued to satisfy the requirement of the archive for the acquisition and implementation of a commercial software solution.']){
  const r=await run(s);assert(r.confirmed.some(x=>x.field==='Deliverable'&&x.evidence===s),s);
 }
});
test('nominal coordinated service duties retain shared object',async()=>{
 const s='Analysis, development and support of the records application are required of the resources.';
 const r=await run(s,'Features');
 assert(r.confirmed.some(x=>x.evidence===s));assert(!r.confirmed.some(x=>x.evidence==='Analysis, development'));
});
test('mandatory upload capability is separated from optional automation preference',async()=>{
 const s='Required features:\n- Manual import tools - (want as much automation as possible).';
 const r=await run(s,'Features');
 assert(r.confirmed.some(x=>x.evidence==='Manual import tools'));assert(!r.confirmed.some(x=>x.evidence.includes('as possible')));
 assert(r.unclear.some(x=>x.evidence.includes('as possible')));
});
test('shared visualization goal does not resolve alternative implementation choice',async()=>{
 const r=await run('Visualize all orders in real time in integrated charts or connect to an external reporting service.','Features');
 assert(r.confirmed.some(x=>x.evidence==='Visualize all orders in real time'));
 assert(!r.confirmed.some(x=>x.evidence.includes('or connect')));assert(r.unclear.some(x=>x.evidence.includes('or connect')));
});
test('solicited product request is distinct from narrative and vague quality modifiers',async()=>{
 const s='The agency is pleased to invite potential bidders to participate in our search for a cutting-edge records platform. The agency seeks a robust and adaptable Records Management System to streamline its catalogue. We are eager to find a partner who will elevate our capabilities. The solution must be flexible enough to adapt to our evolving needs and provide unparalleled scalability.';
 const r=await run(s,'Features');
 assert(r.confirmed.some(x=>x.field==='Deliverable'&&x.evidence==='Records Management System'));
 assert(!r.confirmed.some(x=>/pleased to invite|eager to find|unparalleled scalability|flexible enough/.test(x.evidence)));
});
