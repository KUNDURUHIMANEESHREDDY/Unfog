'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createClauseAdapter}=require('../modules/qwen-clause.cjs');
async function run(source){return (await createClauseAdapter({fetchImpl:async(_,o)=>({ok:true,json:async()=>({message:{content:JSON.stringify(Object.fromEntries(JSON.parse(o.body).format.required.map(k=>[k,'Features'])))}})})}).extract(source)).records;}
for(const text of ['Public map publication depends on approval.','A GPS tracking module is being considered.'])test('tentative: '+text,async()=>assert(!((await run(text)).some(r=>r.status==='confirmed'))));
test('retention criterion is measurable',async()=>assert((await run('Acceptance criteria: the system must retain calibration results for 12 months.')).some(r=>r.status==='confirmed'&&r.field==='Acceptance criteria')));
test('privacy restriction is a real obligation',async()=>assert((await run('The system must not expose student addresses.')).some(r=>r.status==='confirmed')));
