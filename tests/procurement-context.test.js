'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createClauseAdapter}=require('../modules/qwen-clause.cjs');
const {analyze}=require('../engine');
async function run(source,label='Acceptance criteria'){
 const a=createClauseAdapter({fetchImpl:async(_,o)=>({ok:true,json:async()=>({message:{content:JSON.stringify(Object.fromEntries(JSON.parse(o.body).format.required.map(k=>[k,label])))}})})});
 const r=await a.extract(source);
 for(const x of r.records)assert.equal(source.slice(...x.span),x.evidence);
 return r.records;
}
test('possible future list inherits uncertainty without promoting its preamble',async()=>{
 const r=await run('Typical projects that consultants may be assigned to include, but will not be limited to:\n\u2022 Design a portal; and\n\u2022 Configure APIs.\n\u2022 Deploy a database.');
 assert.equal(r.filter(x=>x.status==='confirmed').length,0);
 assert.equal(r.filter(x=>x.status==='unclear'&&/Design a portal|Configure APIs|Deploy a database/.test(x.evidence)).length,3);
 assert(!r.some(x=>/Typical projects|not be limited to|^and$/i.test(x.evidence)));
});
test('procurement vehicle objective is not a product feature or deliverable',async()=>{
 const s='The objective of this supply arrangement is to establish a procurement vehicle for qualified development services on an as and when needed basis.';
 const r=await run(s,'Features');
 assert.equal(r.length,1);assert.equal(r[0].field,'Objective');assert.equal(r[0].status,'confirmed');assert.equal(analyze(s,r).checklist.length,0);
});
test('standalone contextual and connective fragments cannot become acceptance criteria',async()=>{
 const r=await run('Typical projects that consultants may be assigned to include, but will not be limited to:\nand\nor\nbut will not be limited to:');
 assert.equal(r.length,0);
});
test('conditional list ends at an explicit independent commitment',async()=>{
 const r=await run('Possible future assignments may include:\n- Design a portal.\n- Configure APIs.\n\nThe supplier must deliver a monthly report.','Features');
 assert.equal(r.filter(x=>x.status==='unclear').length,2);
 assert(r.some(x=>x.status==='confirmed'&&x.evidence.includes('monthly report')));
});
test('mandatory list remains confirmed',async()=>{
 const r=await run('Required deliverables:\n- Build a portal.\n- Export reports.','Features');
 assert.equal(r.filter(x=>x.status==='confirmed'&&/Build a portal|Export reports/.test(x.evidence)).length,2);
});

test('same-line objective followed by a conditional list governs the next bullets',async()=>{
 const s='The objective of this supply arrangement is to proactively establish a procurement vehicle for development services. Typical future projects may include, but will not be limited to:\n\u2022\tDesign a portal; and\n\u2022\tConfigure APIs.\n\u2022\tDeploy a database.';
 const r=await run(s,'Features');
 assert.deepEqual(r.map(x=>[x.field,x.status]),[['Objective','confirmed'],['Scope uncertainty','unclear'],['Scope uncertainty','unclear'],['Scope uncertainty','unclear']]);
 assert.equal(analyze(s,r).checklist.length,0);
});

test('mandatory list heading is structural, not an independent requirement',async()=>{
 const s='Required deliverables:\n- Build a portal.\n- Export reports.';
 const r=await run(s,'Features');
 assert.equal(r.length,2);
 assert.equal(analyze(s,r).confirmed.length,2);
 assert(!analyze(s,r).records.some(x=>x.evidence==='Required deliverables:'));
});
test('aggregate does not reintroduce contextual list preambles as decisions',async()=>{
 const s='Typical future assignments may include:\n- Design a portal.\n- Configure APIs.';
 const r=await run(s,'Features');
 assert.equal(r.length,2);
 const result=analyze(s,r);
 assert(!result.records.some(x=>x.evidence==='Typical future assignments may include:'));
 assert.equal(result.unclear.length,2);
});
