'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createClauseAdapter}=require('../modules/qwen-clause.cjs'),{analyze}=require('../engine.js'),{assess}=require('../modules/scopeguard.cjs');
async function evaluate(lines){
 const source=lines.join('\n');
 // Deliberately overconfident classifier: exercise the actual admission, reconciliation, engine and advisory guard.
 const adapter=createClauseAdapter({fetchImpl:async(url,o)=>{
  assert.equal(url,'http://127.0.0.1:11434/api/chat');
  return {ok:true,json:async()=>({message:{content:JSON.stringify(Object.fromEntries(JSON.parse(o.body).format.required.map(id=>[id,'Features'])))},done_reason:'stop'})};
 }});
 const extracted=await adapter.extract(source),brief=analyze(source,extracted.records);
 for(const r of brief.records)if(r.span)assert.equal(source.slice(...r.span),r.evidence);
 assert.equal(assess(brief,{projectId:'contextual-withdrawal',history:[],limit:64}).approvalAutomation,'locked');
 return lines.map(line=>{const records=brief.records.filter(r=>r.evidence===line);return records.some(r=>r.status==='confirmed')?'confirmed':records.some(r=>r.status==='unclear')?'unclear':'context';});
}
const cases=[
 {name:'actorless export withdrawal preserves other actions and object qualifiers',lines:['Export monthly audit reports.','Export public audit reports.','Record monthly audit reports.','The board has withdrawn permission to export monthly audit reports.'],expected:['unclear','confirmed','confirmed','unclear']},
 {name:'gerund withdrawal targets imperative but not same actor different object',lines:['Publish exhibition schedules.','Publish volunteer schedules.','Store exhibition schedules.','Publishing exhibition schedules is outside the agreed scope.'],expected:['unclear','confirmed','confirmed','unclear']},
 {name:'noun withdrawal targets imperative with exact object',lines:['Export private inspection records.','Export public inspection records.','Store private inspection records.','Correction: private inspection record exports are excluded.'],expected:['unclear','confirmed','confirmed','unclear']},
 {name:'unrelated explicit withdrawal does not hold an imperative',lines:['Send booking receipts.','The board has withdrawn permission to send promotional offers.'],expected:['confirmed','unclear']},
 {name:'repeat of withdrawn imperative is not authenticated reapproval',lines:['Send trip reminders.','The board has withdrawn permission to send trip reminders.','Send trip reminders again.','Send booking receipts.'],expected:['unclear','unclear','unclear','confirmed']},
 {name:'unqualified notice does not identify a different explicit actor',lines:['The curator must publish exhibition schedules.','Publishing exhibition schedules is outside the agreed scope.'],expected:['confirmed','unclear']},
 {name:'ordinary operational cancellation does not revoke recording',lines:['Record booking receipts.','The application must cancel expired reservations.'],expected:['confirmed','confirmed']}
];
for(const c of cases)test(c.name,async()=>assert.deepEqual(await evaluate(c.lines),c.expected));
