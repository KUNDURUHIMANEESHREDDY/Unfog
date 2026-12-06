'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {clauses}=require('../modules/qwen-clause.cjs');
const {sourceSentenceSpans}=require('../modules/briefcompiler');
const {analyze}=require('../engine');
const fragments=s=>clauses(s).map(x=>{assert.equal(s.slice(x.start,x.start+x.text.length),x.text);return x.text;});
test('a semicolon inside an explicit example enumeration retains its governing object',()=>{
 const s='Hosting organizational structure i.e. departments and aggregates i.e. business areas; directorates';
 assert.deepEqual(fragments(s),[s]);
 assert.deepEqual(sourceSentenceSpans(s).map(x=>x[0]),[s]);
});
test('multiple noun examples remain governed by a single integration requirement',()=>{
 const s='Required features:\n- Integrate other systems e.g. catalogues; archives; asset registers.';
 assert(fragments(s).includes('Integrate other systems e.g. catalogues; archives; asset registers.'));
});
test('independent imperative after example remains separate',()=>{
 const s='Integrate other systems i.e. catalogues; Export reports.';
 assert.deepEqual(fragments(s),['Integrate other systems i.e. catalogues;','Export reports.']);
});
test('independent obligation with subject and modal remains separate',()=>{
 const s='Integrate other systems e.g. catalogues; staff must record dates.';
 assert.deepEqual(fragments(s),['Integrate other systems e.g. catalogues;','staff must record dates.']);
});
test('without governing enumeration cue semicolon still separates short independent fields',()=>{
 const s='Required features:\n- Driver details; Maintenance records.';
 assert(fragments(s).includes('Driver details;'));assert(fragments(s).includes('Maintenance records.'));
});
test('fallback does not reintroduce an orphan example after exact governing evidence',()=>{
 const s='Integrate external systems i.e. catalogues; archives.';
 const r=analyze(s,[{status:'confirmed',field:'Features',evidence:s,span:[0,s.length],question:null}]);
 assert(!r.records.some(x=>x.evidence==='archives.'));
});
test('conditional and exclusion clauses are not swallowed by an example enumeration',()=>{
 for(const tail of ['do not export reports.','optional migration if required.','Deadline is 2027-01-02.']){
  const s='Integrate systems e.g. catalogues; '+tail;
  assert.equal(sourceSentenceSpans(s).length,2,tail);
 }
});

test('independent present-tense clauses are not consumed as examples',()=>{
 for(const tail of ['the portal exports reports.','staff record dates.','users access records.','operators receive alerts.','the supplier delivers training.','all users authenticate.']){
  const s='Integrate systems e.g. catalogues; '+tail;
  assert.equal(sourceSentenceSpans(s).length,2,tail);
 }
});
