'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createClauseAdapter}=require('../modules/qwen-clause.cjs'),{analyze}=require('../engine');
async function run(source,label){
 const a=createClauseAdapter({fetchImpl:async(_,o)=>({ok:true,json:async()=>({message:{content:JSON.stringify(Object.fromEntries(JSON.parse(o.body).format.required.map(k=>[k,label])))}})})});
 const out=analyze(source,(await a.extract(source)).records);for(const r of out.records)if(r.span)assert.equal(source.slice(...r.span),r.evidence);return out;
}
const status=r=>r.confirmed.length?'confirmed':r.unclear.length?'unclear':'context';
for(const s of ['Synchronizing the information into OpenSearch is a possible implementation approach.','Caching the index is a potential implementation option.','The preliminary user stories illustrate possible scope and are not a complete commitment.','Draft use cases illustrate possible scope.']){
 test('proposal cannot be confirmed: '+s,async()=>assert.equal(status(await run(s,'Features')),'unclear'));
}
for(const s of ['Geospatial consumers currently need richer original metadata than the catalog representation provides.','The project tracks publicly displayed metrics.','The measurement changed from unique users to issued API keys on April 10, 2024.','The base-period estimate is USD 1.4 million.','The reporting metric changed from visits to subscriptions on June 2, 2025.','The project tracks published usage statistics.']){
 test('bounded factual context: '+s,async()=>assert.equal(status(await run(s,'Features')),'context'));
}
for(const s of ['Review infrastructure and code security practices with HHS before the API becomes publicly available.','Evaluate API tokens and rate limiting as possible security controls.','Require at least 90 percent test coverage for delivered code.','Travel must receive contracting officer representative approval before booking.','Evaluate caching and compression as possible performance controls.','Require at least 80 percent test coverage for the application.','Expenses must receive manager approval before reimbursement.']){
 test('explicit obligation survives model abstention: '+s,async()=>assert.equal(status(await run(s,'Ignore')),'confirmed'));
}
for(const s of ['Maybe evaluate caching as a possible performance control.','Review security practices before launch if funding is approved.','Require at least 90 percent test coverage if the sponsor approves the budget.','The project must track publicly displayed metrics.','Travel might receive approval before booking.','The project tracks metrics but must export monthly reports.']){
 test('safety or substantive context preserved: '+s,async()=>{const out=await run(s,'Features');if(/^(?:The project must|The project tracks metrics but)/.test(s))assert(out.records.some(r=>r.span));else assert(!out.confirmed.length);});
}
