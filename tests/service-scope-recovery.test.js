'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createClauseAdapter}=require('../modules/qwen-clause.cjs');
const {analyze}=require('../engine');
async function run(s,label){const a=createClauseAdapter({fetchImpl:async(_,o)=>({ok:true,json:async()=>({message:{content:JSON.stringify(Object.fromEntries(JSON.parse(o.body).format.required.map(k=>[k,label])))}})})});const r=analyze(s,(await a.extract(s)).records);assert(r.records.every(x=>!x.span||s.slice(...x.span)===x.evidence));return r;}
test('professional consulting service request survives abstention',async()=>{
 const s='Description of Work:\nThe archive division is seeking Professional Consulting Services to assist in the catalogue update project.';
 assert((await run(s,'Ignore')).confirmed.some(x=>x.field==='Deliverable'&&x.evidence.endsWith('catalogue update project.')));
});
test('RFP request for named professional service survives abstention',async()=>{
 const s='DESCRIPTION OF REQUIREMENT\nThis Request for Proposal (RFP) is being issued for the archive to require the IT Professional Services of Application/Software Architects (Category A.1), Level 3, specializing in the records platform.';
 assert((await run(s,'Ignore')).confirmed.some(x=>x.field==='Deliverable'&&x.evidence.endsWith('records platform.')));
});
test('mixed amendment and summary retains actual software request',async()=>{
 const scope='Summary: The archive has a requirement for the provision, delivery, installation, configuration, maintenance and support of an integrated catalogue software system.';
 const s='AMENDMENT TO CLOSING TIME: Please disregard the old bid closing time. All bids submitted after noon will be non-responsive. '+scope+' Contract period: 5 years plus option periods.';
 const r=await run(s,'Features');assert.deepEqual(r.confirmed.map(x=>[x.field,x.evidence]),[['Deliverable',scope]]);
});
test('numbered category in eligibility context is not a feature',async()=>{
 const s='This requirement is for: The regional archive (RA)\nThis requirement is open only to those Supply Arrangement Holders for the following category:\n\n2.6 Records Management Consultant - Intermediate in the region.\nThe requirement is intended to result in the award of one contract.\nThe portal must export approved records.';
 assert.deepEqual((await run(s,'Features')).confirmed.map(x=>x.evidence),['The portal must export approved records.']);
});
test('wrapped numbered implementation duties preserve source boundaries',async()=>{
 const s='This aims to:\n\n1. Data mine published records and corresponding\nmetadata for the region\n\n2. Update the existing records database to include new records\nfrom the region and the new model\n\n3. Provide access to a spatial data platform that allows visualization and interpretation\nof the dataset';
 const r=await run(s,'Ignore');
 for(const e of ['Data mine published records and corresponding\nmetadata for the region','Update the existing records database to include new records\nfrom the region and the new model','Provide access to a spatial data platform that allows visualization and interpretation\nof the dataset'])assert(r.confirmed.some(x=>x.field==='Features'&&x.evidence===e),e);
});
test('explicit requested maintenance duties survive abstention',async()=>{
 const s='This requirement is for the provision of professional services to assist in the support and maintenance of the records system and limited design and development enhancements to address changing business needs.';
 assert((await run(s,'Ignore')).confirmed.some(x=>x.field==='Deliverable'&&x.evidence===s));
});
test('contingent service proposals never become committed work',async()=>{
 for(const s of ['The archive may be seeking Professional Consulting Services to assist in the catalogue update project.','If the sponsor approves funding, the archive has a requirement for the provision of professional services.','This requirement is for the provision of professional services subject to approval.']){
 assert.equal((await run(s,'Features')).confirmed.length,0,s);}
});

test('inline procurement objective introduction governs the following wrapped numbered list',async()=>{
 const s='By means of the RFP, the regional archive is seeking proposals from bidders for the requirement (Regional records database). This aims to:\n\n1. Data mine published records and corresponding\nmetadata for the region\n\n2. Provide access to a spatial data platform that allows visualization and interpretation\nof the dataset\n\nContract Period: one year.';
 const r=await run(s,'Ignore');
 for(const evidence of ['Data mine published records and corresponding\nmetadata for the region','Provide access to a spatial data platform that allows visualization and interpretation\nof the dataset'])assert(r.confirmed.some(x=>x.field==='Features'&&x.evidence===evidence),evidence);
 assert(!r.confirmed.some(x=>x.evidence.includes('Contract Period')));
});
test('tentative inline objective introduction does not authorize a numbered list',async()=>{
 const s='The archive might consider a reporting portal. This aims to:\n\n1. Provide access to a public dashboard\n\n2. Publish public rankings';
 assert.equal((await run(s,'Features')).confirmed.length,0);
});
