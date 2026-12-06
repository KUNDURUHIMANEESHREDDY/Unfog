'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createClauseAdapter}=require('../modules/qwen-clause.cjs');
const {analyze}=require('../engine');
async function run(s,label='Features'){
 const sent=[];const a=createClauseAdapter({fetchImpl:async(_,o)=>{const b=JSON.parse(o.body);sent.push(...JSON.parse(b.messages[1].content));return {ok:true,json:async()=>({message:{content:JSON.stringify(Object.fromEntries(b.format.required.map(k=>[k,label])))}})};}});
 const x=await a.extract(s),r=analyze(s,x.records);assert(r.records.every(v=>!v.span||s.slice(...v.span)===v.evidence));return {r,x,sent};
}
test('glued incumbent narrative is separate from both requested service packages',async()=>{
 const a='The archive has a requirement for the professional services of a qualified contractor to provide catalogue support for one year';
 const b='In order to support the fulfillment of services, the archive has a requirement to engage the services of a qualified contractor to provide cataloguing, training and other support services.';
 const s=a+' with an additional four one-year option periods.The Centre for Records (CR) is responsible for the overall management of the archive. It is also the main developer of online training, collaborating with other divisions. '+b;
 const {r}=await run(s,'Features');
 assert(r.confirmed.some(x=>x.field==='Deliverable'&&x.evidence===a));
 assert(r.confirmed.some(x=>x.field==='Deliverable'&&x.evidence===b));
 assert(!r.confirmed.some(x=>/option periods|is responsible for|main developer/.test(x.evidence)));
 assert(r.unclear.some(x=>x.evidence.includes('option periods')));
});
test('solicited purchase is a deliverable, renewal is unresolved',async()=>{
 const s='AMENDMENT TO CLOSING TIME: Please disregard the old bid closing time. The archive would like to purchase catalogue software with multi-year options for renewal.';
 const {r}=await run(s,'Features');
 assert.deepEqual(r.confirmed.map(x=>[x.field,x.evidence]),[['Deliverable','The archive would like to purchase catalogue software']]);
 assert(r.unclear.some(x=>x.evidence==='with multi-year options for renewal.'));
});
test('named database solicitation is a deliverable and list remains governed',async()=>{
 const s='By means of the RFP, the archive is seeking proposals from bidders for the requirement (Regional records database). This aims to:\n\n1. Data mine approved records\n\n2. Provide access to the catalogue';
 const {r}=await run(s,'Features');assert(r.confirmed.some(x=>x.field==='Deliverable'&&x.evidence.startsWith('By means of the RFP')));
 assert(r.confirmed.some(x=>x.field==='Features'&&x.evidence==='Data mine approved records'));
});
test('already decided clauses never require model classification',async()=>{
 const s='# Project overview\nBuild a specimen register.\n## Required workflow\nThe portal must store accession IDs.\nMaybe add a marketplace.';
 const {r,x,sent}=await run(s);
 assert.equal(sent.length,0);assert.equal(x.modelCalls,0);assert.equal(x.modelClassified,0);
 assert.equal(r.confirmed.length,2);assert(r.unclear.some(x=>x.evidence.includes('marketplace')));
});
test('only unresolved clauses get model labels, with reconciliation preserved',async()=>{
 const s='# Project overview\nBuild a specimen register.\n## Required workflow\nThe portal must store accession IDs.\nSearchable entries for supervisors.\nCorrection: store accession IDs is no longer required.';
 const {r,x,sent}=await run(s);
 assert.equal(sent.length,1);assert.equal(sent[0].text,'Searchable entries for supervisors.');
 assert.equal(x.modelClassified,1);assert.equal(Object.keys(x.rawLabels).length,1);
 assert(!r.confirmed.some(x=>x.evidence.includes('store accession IDs')));
});
test('tentative purchase outside solicitation cannot be authorized by a positive label',async()=>{
 const {r}=await run('The archive might like to purchase catalogue software with multi-year options for renewal.','Features');assert.equal(r.confirmed.length,0);
});
