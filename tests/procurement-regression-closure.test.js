'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createClauseAdapter}=require('../modules/qwen-clause.cjs');
const {analyze}=require('../engine');
const {sourceSentenceSpans}=require('../modules/briefcompiler');
async function run(s){const a=createClauseAdapter({fetchImpl:async(_,o)=>({ok:true,json:async()=>({message:{content:JSON.stringify(Object.fromEntries(JSON.parse(o.body).format.required.map(k=>[k,'Features'])))}})})});const r=analyze(s,(await a.extract(s)).records);assert(r.records.every(x=>x.span===null||s.slice(...x.span)===x.evidence));return r;}
test('conditional certification and contingent work do not become committed scope',async()=>{
 const r=await run('Should the need change during employment, certification will be sought by the employer. The architect must document all processes.');
 assert(!r.confirmed.some(x=>/Should the need|certification will be sought/.test(x.evidence)));assert(r.confirmed.some(x=>x.evidence.includes('document all processes')));
 assert(r.unclear.some(x=>x.evidence.includes('Should the need change')&&x.evidence.includes('certification')));
});
test('bid closing administration and concatenated company names are not requirements',async()=>{
 const r=await run('The provider must update website content. In no circumstance will such an invitation require Canada to extend a bid closing date.Example Consulting Ltd.The Halifax Consulting Group Inc.Number of Contracts to be awarded: One');
 assert(!r.confirmed.some(x=>/bid closing date|Consulting Group|Contracts to be awarded/.test(x.evidence)));assert(r.confirmed.some(x=>x.evidence.includes('update website content')));
});
test('bidder selection and legal boilerplate are not product capabilities',async()=>{
 const r=await run('The system must store records. This procurement is not subject to a Comprehensive Land Claims Agreement.Security Requirements: This contract does not include a security requirement.It is the authority’s intention to award a single contract for this requirement.Bidders are to refer to the Request for Proposal (RFP) for the detailed requirement.The basis of selection shall be the compliant Bidder that offers the lowest-cost compliant proposal.');
 assert(!r.confirmed.some(x=>/Land Claims|award a single contract|Bidders are to refer|basis of selection/.test(x.evidence)));assert(r.confirmed.some(x=>x.evidence.includes('store records')));
});
test('escaped entity semicolons are not sentence terminators',()=>{
 const s='Innovation, Science &amp; Economic Development Canada requires a training course. Export reports; retain records.';
 assert.deepEqual(sourceSentenceSpans(s).map(m=>m[0]),['Innovation, Science &amp; Economic Development Canada requires a training course.','Export reports;','retain records.']);
});
test('current integration activities and prerequisites are not new work commitments',async()=>{
 const r=await run('The organization is in the phase of integrating on-premise data from the legacy system. Digital modulation theory and principles is an evolving and comprehensive subject and is considered mandatory prerequisite knowledge for continued training. The supplier must integrate the records with the portal.');
 assert(!r.confirmed.some(x=>/is in the phase|prerequisite knowledge/.test(x.evidence)));assert(r.confirmed.some(x=>x.evidence.includes('must integrate')));
});
test('missing spaces recover explicit duties without splitting company names after corporate suffixes',()=>{
 const s='The archive is ready.The system must store data. Example Ltd.The Halifax Consulting Group Inc.';
 assert.deepEqual(sourceSentenceSpans(s).map(m=>m[0]),['The archive is ready.','The system must store data.','Example Ltd.The Halifax Consulting Group Inc.']);
});
test('conditional assignments after as-needed language stay unresolved',async()=>{
 const r=await run('We are seeking contractors on an \u2018as needed\u2019 basis, to assist in the solution design. The contractor must document the interface.');
 assert(!r.confirmed.some(x=>/as needed/.test(x.evidence)));assert(r.confirmed.some(x=>x.evidence.includes('document the interface')));
});

test('a concatenated solicitation restriction does not swallow a preceding legitimate duty',async()=>{
 const s='The authority requires advice and guidance in implementing code changes to its Internet site.This requirement is open only to those qualified suppliers.';
 const r=await run(s);
 assert(r.confirmed.some(x=>x.evidence.includes('advice and guidance')));
 assert(!r.confirmed.some(x=>/open only to/.test(x.evidence)));
});
test('trade-agreement metadata does not contaminate a preceding procurement request',async()=>{
 const s='The client requires a document archive for its laboratory.Applicable Trade Agreements: Canada Free Trade Agreement (CFTA)There will be no set-aside for small businesses.';
 const r=await run(s);
 assert(r.confirmed.some(x=>x.evidence.includes('document archive')));
 assert(!r.confirmed.some(x=>/Trade Agreements|no set-aside/.test(x.evidence)));
});
