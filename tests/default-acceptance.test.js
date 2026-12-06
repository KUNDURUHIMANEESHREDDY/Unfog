'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {makeAnnotation}=require('../verification/v030/reviewer-core.cjs');
const {prepare,adjudicatorPacket}=require('../verification/v020/review-intake.cjs');
const sha=b=>createHash('sha256').update(b).digest('hex');
const runner=()=>require('../verification/v031/run-default-acceptance.cjs');
function fixture(n=100){
 // Structural test doubles only; these are NOT independent human annotations.
 const manifest={cases:Array.from({length:n},(_,i)=>({id:'fixture-'+i,source:'Build register '+i+'. No public maps.',provenance:'test fixture only',family:'fixture-'+i,split:'acceptance',permissionCleared:true,independentlyAuthored:true}))};
 const options={min:1};
 function fill(p,reviewer){p.reviewer=reviewer;for(const c of p.cases){const end=c.source.indexOf('.')+1;c.records=[{field:'Deliverable',status:'confirmed',span:[0,end],evidence:c.source.slice(0,end)}];c.forbidden=[{span:[end+1,c.source.length],evidence:c.source.slice(end+1),reason:'Explicit exclusion'}];c.completed=true;if('reason'in c)c.reason='Test-only decision';}return p;}
 const a=fill(prepare(manifest,options),'fixture-a'),b=fill(prepare(manifest,options),'fixture-b'),c=fill(adjudicatorPacket(manifest,a,b,options),'fixture-c');
 return {manifest,reviewA:a,reviewB:b,adjudicated:c};
}
const frozen=b=>Buffer.from(JSON.stringify(b));
test('reviewer supports exact operational constraints',()=>assert.equal(makeAnnotation('Keep service online.',0,20,'confirmed','Operational constraint').field,'Operational constraint'));
test('default acceptance preflight rejects fewer than 100 briefs',()=>{const b=frozen(fixture(99));assert.throws(()=>runner().preflight(b,sha(b)),/100/);});
test('default acceptance preflight rejects changed frozen bytes',()=>{const b=frozen(fixture());assert.throws(()=>runner().preflight(b,'0'.repeat(64)),/hash/i);});
test('default acceptance preflight rejects nonacceptance split',()=>{const f=fixture();f.manifest.cases[0].split='train';const b=frozen(f);assert.throws(()=>runner().preflight(b,sha(b)),/acceptance/i);});
test('default acceptance preflight rejects contradictory adjudication',()=>{const f=fixture();const c=f.adjudicated.cases[0];c.forbidden.push({...c.records[0],reason:'excluded'});const b=frozen(f);assert.throws(()=>runner().preflight(b,sha(b)),/overlap/i);});
test('default acceptance preflight rejects altered comparison',()=>{const f=fixture();f.adjudicated.cases[0].reviewA.records=[];const b=frozen(f);assert.throws(()=>runner().preflight(b,sha(b)),/comparison/i);});
test('default acceptance scoring includes engine fallback and counts inference errors',async()=>{const f=fixture(1);const {assemble}=require('../verification/v020/review-intake.cjs');const gold=assemble(f.manifest,f.reviewA,f.reviewB,f.adjudicated,{min:1});const source=gold.cases[0].source;const e=source.slice(0,source.indexOf('.')+1);const ok=await runner().evaluate(gold,{adapter:{model:'fixture-model',extract:async()=>({model:'fixture-model',records:[{field:'Deliverable',status:'confirmed',span:[0,e.length],evidence:e}],elapsedMs:1})}});assert.equal(ok.metrics.counts.confirmed.tp,1);assert(ok.predictions.cases[0].records.some(r=>r.status==='unclear'&&r.evidence.includes('No public maps')));assert.equal(ok.metrics.structuralGate,false);const bad=await runner().evaluate(gold,{adapter:{model:'fixture-model',extract:async()=>{throw Error('unavailable');}}});assert.equal(bad.metrics.errors,1);assert.equal(bad.metrics.structuralGate,false);});

test('acceptance intake requires all three decision classes',()=>{const b=frozen(fixture());assert.throws(()=>runner().preflight(b,sha(b)),/class coverage/i);});
test('normalized duplicate source cannot satisfy minimum count',()=>{const f=fixture();f.manifest.cases[1].source=f.manifest.cases[0].source.toUpperCase();const b=frozen(f);assert.throws(()=>runner().preflight(b,sha(b)),/duplicate/i);});
test('three-role metadata does not imply acceptance: structurally valid test bundle only',()=>{const f=fixture();for(const r of [f.reviewA,f.reviewB,f.adjudicated]){const c=r.cases[0];const e=c.forbidden[0];c.records.push({field:'Scope uncertainty',status:'unclear',span:e.span,evidence:e.evidence});}f.adjudicated.cases[0].reviewA.records=f.reviewA.cases[0].records;f.adjudicated.cases[0].reviewB.records=f.reviewB.cases[0].records;const b=frozen(f);assert.equal(runner().preflight(b,sha(b)).cases.length,100);});
