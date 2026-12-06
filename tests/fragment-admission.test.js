'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createClauseAdapter}=require('../modules/qwen-clause.cjs');
const {analyze}=require('../engine');
async function run(s,label='Acceptance criteria'){
 const a=createClauseAdapter({fetchImpl:async(_,o)=>({ok:true,json:async()=>({message:{content:JSON.stringify(Object.fromEntries(JSON.parse(o.body).format.required.map(k=>[k,label])))}})})});
 const x=await a.extract(s),r=analyze(s,x.records);
 assert(r.records.every(x=>x.span===null||s.slice(...x.span)===x.evidence));
 return r;
}
test('divider lines, naked amendment identifiers and bare numbers never become confirmed requirements',async()=>{
 const r=await run('Build a portal.\n----------\nAMD002\n2027\n123.45\nAmendment 002 is raised to modify following sections of the RFP:\n- Solicitation closing date on the cover page');
 assert(!r.confirmed.some(x=>/^(?:[-]+|AMD\d+|\d+(?:\.\d+)?)$/.test(x.evidence)));
 assert(!r.confirmed.some(x=>/Amendment 002|Solicitation closing/.test(x.evidence)));
});
test('model acceptance label does not establish completion criteria without testable obligation',async()=>{
 const r=await run('Background information about the organization.\nThe supplier must provide a searchable catalogue.\nAcceptance criteria: modern and beautiful.');
 assert(!r.confirmed.some(x=>x.field==='Acceptance criteria'));
 assert(r.unclear.some(x=>x.evidence.includes('modern and beautiful')));
});
test('measurable or objectively checkable acceptance is preserved',async()=>{
 for(const s of ['Acceptance criteria: support 500 concurrent users with response time below 2 seconds.','Completion will be accepted only after all 20 records import successfully.','All submitted records must pass validation.']){
 const r=await run(s);assert(r.confirmed.some(x=>x.field==='Acceptance criteria'),s);
 }
});
test('legitimate short requirements and shared predicate data fields survive',async()=>{
 const r=await run('Export reports.\nRecord dates.\nArtists must enter the title and medium of each artwork.','Features');
 assert(r.confirmed.some(x=>x.evidence==='Export reports.'));
 assert(r.confirmed.some(x=>x.evidence==='Record dates.'));
 assert(r.confirmed.some(x=>x.evidence==='title'));
 assert(r.confirmed.some(x=>x.evidence.includes('medium')));
});
test('wrapped sentence does not turn line continuation into a standalone acceptance record',async()=>{
 const r=await run('The system must export all selected\nrecords in CSV format.\nAcceptance criteria: all exported rows match the source records.');
 assert(!r.confirmed.some(x=>x.evidence==='records in CSV format.'));
 assert(r.confirmed.some(x=>x.evidence.includes('selected\nrecords')));
});
