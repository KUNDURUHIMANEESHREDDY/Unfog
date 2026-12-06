'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {analyze,compile,reviewOnly}=require('../engine');
const {simulate}=require('../modules/clienttwin.cjs'),{inspect}=require('../modules/ambiguitylab.cjs'),{assess}=require('../modules/scopeguard.cjs');
const {createClauseAdapter}=require('../modules/qwen-clause.cjs');
const adapter=createClauseAdapter({fetchImpl:async(_,o)=>{const p=JSON.parse(o.body);return {ok:true,json:async()=>({message:{content:JSON.stringify(Object.fromEntries(p.format.required.map(k=>[k,'Features'])))}})};}});
async function modes(s){return [analyze(s),analyze(s,(await adapter.extract(s)).records)];}
const provider=/payment provider/i;
function blocked(b,field,re){
 assert(b.missing.some(r=>r.field===field)||b.unclear.some(r=>r.field===field));
 assert(!b.questions.some(q=>re.test(q)));
 assert(!compile(b).split('## Questions for the client')[1].split('Readiness heuristic')[0].match(re));
 assert(!simulate(b,{limit:24}).decisions.some(d=>d.field===field));
 assert(!inspect(b,{limit:32}).findings.some(d=>d.field===field&&d.kind==='missing-prerequisite'));
 assert(!assess(b,{projectId:'p',limit:64}).risks.some(d=>d.field===field&&d.kind==='open-decision'));
}
for(const s of ['Build a website. Maybe online payments.','Build a website. No online payments. Include online payments.','Build a website. Online payments are not approved. Include checkout.']){
 test('payment scope before provider: '+s,async()=>{for(const b of await modes(s)){blocked(b,'Payment provider',provider);assert(b.questions.length);}});
}
test('actual affirmative clarification activates provider, without confirming it',async()=>{
 const s='Build a website. Maybe online payments.\n\nClient clarification:\nInclude online payments.';
 for(const b of await modes(s)){assert(b.questions.some(q=>provider.test(q)));assert(!b.confirmed.some(r=>r.field==='Payment provider'));}
});
test('uncertain product defers catalogue sizing',async()=>{
 for(const b of await modes('Maybe build an e-commerce store.'))blocked(b,'Catalogue scope',/how many products/i);
});
test('confirmed catalogue activates sizing',async()=>{
 for(const b of await modes('Build an e-commerce store.'))assert(b.questions.some(q=>/how many products/i.test(q)));
});
test('review-only cannot activate a payment provider',()=>blocked(reviewOnly('Build a website. Include online payments.'),'Payment provider',provider));
test('unrelated optional feature does not defer confirmed payment',async()=>{
 for(const b of await modes('Build a website. Include online payments. Maybe add notifications.'))assert(b.questions.some(q=>provider.test(q)));
});
