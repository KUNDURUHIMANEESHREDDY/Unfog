'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createClauseAdapter}=require('../modules/qwen-clause.cjs'),{analyze}=require('../engine.js'),{assess}=require('../modules/scopeguard.cjs');
async function run(lines){
 const source=lines.join('\n'),a=createClauseAdapter({fetchImpl:async(_,o)=>({ok:true,json:async()=>({done_reason:'stop',message:{content:JSON.stringify(Object.fromEntries(JSON.parse(o.body).format.required.map(id=>[id,'Unclear'])))}})})});
 const out=analyze(source,(await a.extract(source)).records);
 for(const r of out.records)if(r.span)assert.equal(source.slice(...r.span),r.evidence);
 assert.equal(assess(out,{projectId:'audit-retention-test',history:[],limit:64}).approvalAutomation,'locked');
 return lines.map(text=>{const at=source.indexOf(text),hits=out.records.filter(r=>r.span&&r.span[0]<at+text.length&&at<r.span[1]);return hits.some(r=>r.status==='confirmed')?'confirmed':hits.some(r=>r.status==='unclear')?'unclear':'context';});
}
test('explicit audit retention independent of proposed catalog portal survives model abstention',async()=>assert.deepEqual(await run(['A catalog portal is one possible technical option.','Store audit records.','The proposed catalog portal must display stock totals.']),['unclear','confirmed','unclear']));
test('unambiguous audit log retention is an operational duty',async()=>assert.deepEqual(await run(['Retain audit logs.','Persist audit records.']),['confirmed','confirmed']));
test('optional or excluded audit retention cannot be promoted',async()=>{const r=await run(['Consider storing audit records.','Store audit records if funding is approved.','Do not store audit logs.']);assert(r.every(x=>x!=='confirmed'));});
test('scope withdrawal still holds exact audit retention',async()=>assert.deepEqual(await run(['Store audit records.','The board has withdrawn permission to store audit records.']),['unclear','unclear']));
test('private or sensitive storage and historical descriptions are not deterministically confirmed',async()=>{const r=await run(['Store private audit records.','Store sensitive audit logs.','The current application stores audit records.']);assert(r.every(x=>x!=='confirmed'));});
