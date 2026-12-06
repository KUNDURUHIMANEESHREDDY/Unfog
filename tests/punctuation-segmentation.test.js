'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {clauses,createClauseAdapter}=require('../modules/qwen-clause.cjs');
const {analyze}=require('../engine');
const fragments=s=>clauses(s).map(x=>{assert.equal(s.slice(x.start,x.start+x.text.length),x.text);return x.text;});
async function run(s,label='Features'){
 const a=createClauseAdapter({fetchImpl:async(_,o)=>({ok:true,json:async()=>({message:{content:JSON.stringify(Object.fromEntries(JSON.parse(o.body).format.required.map(k=>[k,label])))}})})});
 const r=analyze(s,(await a.extract(s)).records);assert(r.records.every(x=>x.span===null||s.slice(...x.span)===x.evidence));return r;
}
test('abbreviations do not detach illustrative integration targets',()=>{
 const s='Ability to develop web service APIs with other software systems i.e. Telematics. Export reports.';
 assert.deepEqual(fragments(s),['Ability to develop web service APIs with other software systems i.e. Telematics.','Export reports.']);
});
test('nested punctuation retains balanced parenthetical qualifiers',()=>{
 const s='Upload records (e.g. CSV; JSON [optional]; XML). Export reports.';
 assert.deepEqual(fragments(s),['Upload records (e.g. CSV; JSON [optional]; XML).','Export reports.']);
});
test('decimal versions and decimal thresholds survive as intact evidence',()=>{
 const s='Acceptance criteria: respond in 1.5 seconds using API v2.1. Export reports.';
 assert.deepEqual(fragments(s),['Acceptance criteria: respond in 1.5 seconds using API v2.1.','Export reports.']);
});
test('quoted labels preserve punctuation and apostrophes are not quote openers',()=>{
 const s='Store the label "Ready; review?". Record the customer\'s name. Export reports.';
 assert.deepEqual(fragments(s),['Store the label "Ready; review?".','Record the customer\'s name.','Export reports.']);
});
test('conditional parenthetical examples cannot become independent confirmed requirements',async()=>{
 const r=await run('Required features:\n- Import records (e.g. CSV; JSON if required).\n- Export reports.');
 assert(!r.confirmed.some(x=>/JSON if required|^CSV/.test(x.evidence)));
 assert(r.confirmed.some(x=>x.evidence==='Export reports.'));
 assert(r.unclear.some(x=>x.evidence.includes('Import records (e.g. CSV; JSON if required).')));
});
test('semantic fallback does not create orphan evidence after an abbreviation or nested qualifier',async()=>{
 const r=await run('Ability to integrate other software systems i.e. Telematics. Upload files (CSV; XML).');
 assert(!r.records.some(x=>/^(?:Telematics\.|XML\)\.)$/.test(x.evidence)));
});
test('unbalanced punctuation must not hide explicit exclusion from confirmation',async()=>{
 const r=await run('Build a portal (example only; no approved scope. Export reports.');
 assert.equal(r.confirmed.length,0);
});
test('recognized abbreviations still allow genuine independent sentences',()=>{
 const s='Store records for Acme Ltd. Export reports. Use e.g. CSV for examples.';
 assert.deepEqual(fragments(s),['Store records for Acme Ltd.','Export reports.','Use e.g. CSV for examples.']);
});

test('wrapped uppercase nested qualifiers remain attached to their governing clause',()=>{
 const s='Upload records (e.g.\nCSV; JSON [optional]).\nExport reports.';
 assert.deepEqual(fragments(s),['Upload records (e.g.\nCSV; JSON [optional]).','Export reports.']);
});
test('curly quoted labels and supplementary Unicode preserve exact offsets',()=>{
 const s='Store the label \u201cReady; review?\u201d. Record the customer\u2019s \u{1f4c1} folder.';
 assert.deepEqual(fragments(s),['Store the label \u201cReady; review?\u201d.','Record the customer\u2019s \u{1f4c1} folder.']);
});
