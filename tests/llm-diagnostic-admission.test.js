'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {createClauseAdapter,clauses}=require('../modules/qwen-clause.cjs');
const {analyze}=require('../engine');
const {sourceSentenceSpans}=require('../modules/briefcompiler');
async function run(s,label='Features'){const a=createClauseAdapter({fetchImpl:async(_,o)=>({ok:true,json:async()=>({message:{content:JSON.stringify(Object.fromEntries(JSON.parse(o.body).format.required.map(k=>[k,label])))}})})});const r=analyze(s,(await a.extract(s)).records);assert(r.records.every(x=>x.span===null||s.slice(...x.span)===x.evidence));return r;}
test('qualification of bidders and suppliers is not functionality, even inside required bullets',async()=>{
 const r=await run('Required features:\n- Export reports.\n- Supplier must have earned accreditation status.\n\nBidders must have recognition status or be working toward it.\nThe system must display supplier recognition status.');
 assert(!r.confirmed.some(x=>/^(?:Supplier|Bidders) must have/.test(x.evidence)));assert(r.confirmed.some(x=>x.evidence.includes('display supplier recognition status')));
});
test('non-bullet section labels do not become additional requirements; governed bullet remains valid',async()=>{
 const r=await run('Implementation of the intranet site\n\nThe provider must implement the intranet site.\n\nMaintenance\n\nThe provider must maintain the website.\nRequired features:\n- Maintenance');
 assert(!r.confirmed.some(x=>x.evidence==='Implementation of the intranet site'));
 assert.equal(r.confirmed.filter(x=>x.evidence==='Maintenance').length,1);
 assert(r.confirmed.some(x=>x.evidence.includes('maintain the website')));
});
test('background descriptions are not contractor obligations',async()=>{
 const r=await run('A department is modernizing and standardizing its incident management capability. One of the ways it is doing this is by implementing a standardized methodology. The objective is to hire a Contractor to develop and deliver training exercises.');
 assert(!r.confirmed.some(x=>/modernizing and standardizing|One of the ways it is doing this/.test(x.evidence)));assert(r.confirmed.some(x=>x.evidence.includes('develop and deliver training exercises')));
});
test('definite request for a named product survives a model abstention',async()=>{
 const r=await run('The education division requires a digital asset management (DAM) system and brand portal for its extranet.','Ignore');
 assert(r.confirmed.some(x=>x.field==='Deliverable'&&x.evidence.includes('digital asset management (DAM) system and brand portal')));
});
test('tentative or negative named product stays unresolved',async()=>{
 for(const s of ['The division may require a digital asset management system.','The division requires a digital asset management system if funded.','The division does not require a digital asset management system.','The division requires a digital asset management system or a booking portal.']){
  const r=await run(s,'Ignore');assert.equal(r.confirmed.length,0,s);
 }
});
test('recognize concatenated document sentences without splitting domains, versions, or abbreviations',()=>{
 const s='A repository is required.There are two options.The system must store data. Visit example.COM. Use API v2.1 and e.g. CSV.';
 assert.deepEqual(sourceSentenceSpans(s).map(m=>m[0]),['A repository is required.','There are two options.','The system must store data.','Visit example.COM.','Use API v2.1 and e.g. CSV.']);
});
test('explicit objective heading and glued infinitives retain individual capabilities',()=>{
 const s='The key objectives for the new platform are:To provide asset access.To maintain an organized collection.To track downloads.To enable additional tenants.';
 const c=clauses(s);for(const part of ['To provide asset access.','To maintain an organized collection.','To track downloads.','To enable additional tenants.'])assert(c.some(x=>x.text===part),part);
});

test('supplier record management is a genuine obligation, not supplier eligibility',async()=>{
 const r=await run('The supplier must maintain certification records in the portal.');
 assert(r.confirmed.some(x=>x.evidence.includes('maintain certification records')));
});

test('explicit new-platform objectives survive abstention without inventing design detail',async()=>{
 const s='The key objectives for the new archive platform are:To provide access to photographs in a user friendly, online shop-like, experience.We want our photographs to be easily searched and found by users.To maintain an organized collection.To track downloads.To have a solution that enables additional tenants.';
 const r=await run(s,'Ignore');
 for(const v of ['provide access to photographs','easily searched and found','organized collection','track downloads','additional tenants'])assert(r.confirmed.some(x=>x.evidence.includes(v)),v);
 assert(!r.confirmed.some(x=>/user friendly/.test(x.evidence)));
 assert(r.unclear.some(x=>/user friendly/.test(x.evidence)));
});
test('objective context does not authorize an alternative or leak into a later section',async()=>{
 const s='The key objectives for the new archive platform are:To provide access to photographs.To enable tenants if funding is available.To create a portal or a dashboard.\n\nBackground\nTo build a warehouse.';
 const r=await run(s,'Ignore');
 assert(r.confirmed.some(x=>x.evidence.includes('provide access')));
 assert(!r.confirmed.some(x=>/funding|or a dashboard|warehouse/.test(x.evidence)));
});
test('current software descriptions and proposal alternatives are not committed features',async()=>{
 const r=await run('AB\u2019s current archive is both a repository and a distribution tool. The archive is currently accessed by 200 users. Proponents may submit a proposal for Scope of Work A or Scope of Work B. The system must store data.');
 assert(!r.confirmed.some(x=>/current archive|currently accessed|Proponents may submit/.test(x.evidence)));
 assert(r.confirmed.some(x=>x.evidence.includes('store data')));
});
