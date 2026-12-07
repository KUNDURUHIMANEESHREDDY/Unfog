'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createClauseAdapter}=require('../modules/qwen-clause.cjs'),{analyze}=require('../engine.js'),{assess}=require('../modules/scopeguard.cjs');
async function run(source,label='Features'){
 const a=createClauseAdapter({fetchImpl:async(_,o)=>({ok:true,json:async()=>({message:{content:JSON.stringify(Object.fromEntries(JSON.parse(o.body).format.required.map(k=>[k,label])))}})})});
 const r=analyze(source,(await a.extract(source)).records);for(const x of r.records)if(x.span)assert.equal(source.slice(...x.span),x.evidence);assert.equal(assess(r,{projectId:'nonlocal-reference',history:[],limit:64}).approvalAutomation,'locked');return r;
}
const status=(r,s)=>{const a=r.records.filter(x=>x.evidence===s);return a.some(x=>x.status==='confirmed')?'confirmed':a.some(x=>x.status==='unclear')?'unclear':'context';};
for(const s of ['The earlier request to change core persistence behavior was declined.','An out-of-sync or degraded application state does not by itself indicate a controller execution failure.','The existing noninteractive path exits before the normal turn-completion save occurs.','The earlier request to change the report layout was declined.','The existing import path exits before the normal validation step occurs.'])test('bounded historical context '+s,async()=>assert.equal(status(await run(s),s),'context'));
for(const s of ['Export completion requires successful validation.','Publication depends on completed review.','Delivery is contingent on completed testing.'])test('explicit nonmodal dependency '+s,async()=>assert.equal(status(await run(s,'Ignore'),s),'confirmed'));
for(const s of ['Publication depends on funding approval.','Publication might depend on completed review.','Delivery is contingent on completed testing if the sponsor agrees.'])test('no implicit approval '+s,async()=>assert.notEqual(status(await run(s,'Ignore'),s),'confirmed'));
const p='A reporting dashboard is proposed, subject to agreement on format.';
test('named nonlocal reference across paragraph',async()=>{const s='For this reporting dashboard, show daily totals.';assert.equal(status(await run(p+'\nCreate a separate library portal.\n\n'+s),s),'unclear');});
test('explicit name after unrelated duty stays provisional',async()=>{const s='The reporting dashboard must show daily totals.';assert.equal(status(await run(p+'\nCreate a separate library portal.\n'+s),s),'unclear');});
test('ambiguous short name after two proposals remains provisional',async()=>{const s='For this dashboard, show daily totals.';assert.equal(status(await run(p+'\nA lending dashboard is proposed, subject to agreement on layout.\n'+s),s),'unclear');});
test('nonmatching named duty stays confirmed',async()=>{const s='The inventory dashboard must show daily totals.';assert.equal(status(await run(p+'\n'+s),s),'confirmed');});
test('explicit named reference after four adjacent references remains provisional',async()=>{const s='The reporting dashboard must show daily totals.';assert.equal(status(await run(p+'\nIt must show totals.\nIt must show alerts.\nIt must show counts.\nIt must show names.\n'+s),s),'unclear');});
