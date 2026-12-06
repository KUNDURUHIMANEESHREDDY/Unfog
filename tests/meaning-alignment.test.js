'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {scoreCase}=require('../verification/development/meaning-alignment.cjs');
const source='Staff must record names and dates. Maybe send alerts.';
const row=(evidence,field='Features')=>({status:'confirmed',field,evidence,span:[source.indexOf(evidence),source.indexOf(evidence)+evidence.length]});
const ref=[row('names'),row('dates')],pred=[row('Staff must record names and dates.')];
const group={references:[0,1],predictions:[0],reason:'Same mandatory data-entry duty, two atomic values in one clause.'};
test('reviewed many-to-one equivalence credits both reference units and one prediction without relaxing exact scoring',()=>{
 const s=scoreCase(source,ref,pred,[group],[{evidence:'Maybe send alerts.',span:[35,53]}]);
 assert.equal(s.meaning.referenceMatched,2);assert.equal(s.meaning.predictionMatched,1);assert.equal(s.fieldAware.referenceMatched,2);assert.equal(s.exact.referenceMatched,0);
});
test('meaning match with wrong field does not count as field-correct',()=>{
 const s=scoreCase(source,ref,[row('Staff must record names and dates.','Audience')],[group],[]);
 assert.equal(s.meaning.referenceMatched,2);assert.equal(s.fieldAware.referenceMatched,0);
});
test('unreviewed overlap is not a meaning match and omitted records remain unmatched',()=>{
 const s=scoreCase(source,ref,pred,[],[]);
 assert.equal(s.meaning.referenceMatched,0);assert.equal(s.meaning.predictionMatched,0);assert.equal(s.unmatchedReferences.length,2);assert.equal(s.unmatchedPredictions.length,1);
});
test('reject duplicate alignment, nonexistent index, missing reason and tampered evidence',()=>{
 assert.throws(()=>scoreCase(source,ref,pred,[group,{...group,references:[1]}],[]),/duplicate/i);
 assert.throws(()=>scoreCase(source,ref,pred,[{...group,predictions:[9]}],[]),/index/i);
 assert.throws(()=>scoreCase(source,ref,pred,[{...group,reason:''}],[]),/reason/i);
 assert.throws(()=>scoreCase(source,ref,[{...pred[0],evidence:'invented'}],[group],[]),/evidence/i);
});
test('forbidden overlaps are reported even when an equivalent grouping is supplied',()=>{
 const x=row('Maybe send alerts.');
 const s=scoreCase(source,[x],[x],[{references:[0],predictions:[0],reason:'Same text.'}],[{span:x.span,evidence:x.evidence}]);
 assert.equal(s.forbiddenOverlapPairs,1);
});
