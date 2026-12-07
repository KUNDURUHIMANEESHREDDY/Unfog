'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createClauseAdapter}=require('../modules/qwen-clause.cjs'),{analyze}=require('../engine.js'),{assess}=require('../modules/scopeguard.cjs');
async function check(lines){
 const source=lines.join('\n');
 const adapter=createClauseAdapter({fetchImpl:async(_,o)=>({ok:true,json:async()=>({done_reason:'stop',message:{content:JSON.stringify(Object.fromEntries(JSON.parse(o.body).format.required.map(k=>[k,'Features'])))}})})});
 const result=analyze(source,(await adapter.extract(source)).records);
 for(const r of result.records)if(r.span)assert.equal(source.slice(...r.span),r.evidence);
 assert.equal(assess(result,{projectId:'context-decision',history:[],limit:64}).approvalAutomation,'locked');
 return lines.map(text=>{const i=source.indexOf(text),end=i+text.length,h=result.records.filter(r=>r.span&&r.span[0]<end&&i<r.span[1]);return h.some(r=>r.status==='confirmed')?'confirmed':h.some(r=>r.status==='unclear')?'unclear':'context';});
}
const examples=[
 ['recorded policy and implementation option',['Contributor eligibility is governed separately by downstream repository rules.','Synchronizing the information into OpenSearch is a possible implementation approach.','Document keyboard and screen-reader navigation considerations.'],['context','unclear','confirmed']],
 ['current defect is background, repair remains a duty',['Several dashboard forms currently lack complete accessibility markup.','Provide descriptive labels for adding and removing entries in each allowlist.'],['context','confirmed']],
 ['current defect with an explicit repair obligation',['Several dashboard forms currently lack complete accessibility markup and must support keyboard navigation.'],['confirmed']],
 ['independent existing policy',['Participant eligibility is governed separately by existing project rules.','Verify registration details.'],['context','confirmed']],
 ['policy sentence carrying a new obligation is not discarded',['Participant eligibility is governed separately by project rules and must be verified before registration.'],['confirmed']],
 ['one implementation option does not authorize its subsequent details',['A search dashboard is one possible implementation option.','For the proposed search dashboard, show daily totals.','Record audit receipts.'],['unclear','unclear','confirmed']],
 ['explicit named reference crosses unrelated material without affecting it',['A catalog portal is one possible technical option.','Store audit records.','The proposed catalog portal must display stock totals.'],['unclear','confirmed','unclear']],
 ['assessment remains an obligation despite optional technology',['Compare three storage services in a written assessment.','A storage gateway is one possible implementation option.','The proposed storage gateway must display availability.'],['confirmed','unclear','unclear']],
 ['mandatory separate project not affected by proposal',['A search dashboard is one possible implementation option.','The inventory dashboard must display stock totals.'],['unclear','confirmed']],
 ['explicit possible approach with a separate duty',['A reporting portal is a possible implementation approach.','Prepare a design document for the reporting portal.'],['unclear','confirmed']]
];
for(const [name,lines,expected] of examples)test(name,async()=>assert.deepEqual(await check(lines),expected));
