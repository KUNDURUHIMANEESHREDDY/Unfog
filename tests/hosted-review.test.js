'use strict';
const {test}=require('node:test'),a=require('node:assert/strict'),vm=require('node:vm');
const {bundle}=require('../verification/mvp/build-guided-static.cjs');
const Unfog=require('../engine'),dna=require('../modules/scopedna.cjs'),guard=require('../modules/scopeguard.cjs');
const plain=x=>JSON.parse(JSON.stringify(x));
test('hosted browser review matches Node engine and preserves review locks',async()=>{
 const c=vm.createContext({TextEncoder,structuredClone,BriefCompiler:require('../modules/briefcompiler'),ClientTwin:require('../modules/clienttwin.cjs'),AmbiguityLab:require('../modules/ambiguitylab.cjs')});
 vm.runInContext('globalThis.window=globalThis',c);vm.runInContext(bundle(),c);
 const request=async(url,body)=>{const r=await c.UnfogHosted.request(url,{method:'POST',body:JSON.stringify(body)});return {status:r.status,data:await r.json()};};
 for(const source of ['Build a craft store website. Include search. Budget is INR 18000.','Build a website for caf\u00e9 records. Include search.','Build a website. Include notifications. Budget is INR 9000.']){
  const brief=Unfog.analyze(source),options={projectId:'hosted-test',reviewedBy:'test-reviewer',reviewedAt:'2026-12-07T00:00:00.000Z',reviewedRecordIds:brief.confirmed.map(r=>r.id)};
  const base=dna.createBaseline(brief,options),actual=await request('/api/scopedna',{action:'baseline',brief,options});
  a.equal(actual.status,200);a.deepEqual(plain(actual.data),plain(base));
  const history=[base],next=Unfog.analyze(source+'\nInclude online payments.'),opts={projectId:'hosted-test',completeRevision:true,matches:[]};
  a.deepEqual(plain((await request('/api/scopedna',{action:'history',history,projectId:opts.projectId})).data),plain(dna.validateHistory(history,opts.projectId)));
  a.deepEqual(plain((await request('/api/scopedna',{action:'compare',baseline:base,brief:next,options:opts})).data),plain(dna.compare(base,next,opts)));
  const assessment=await request('/api/scopeguard',{action:'assess',brief:next,options:{...opts,history}});
  a.equal(assessment.status,200);a.deepEqual(plain(assessment.data),plain(guard.assess(next,{...opts,history})));a.equal(assessment.data.approvalAutomation,'locked');
  a.equal((await request('/api/scopedna',{action:'history',history:[{...base,fingerprint:'bad'}],projectId:opts.projectId})).status,400);
 }
 a.equal((await request('/api/analyze',{source:'Build a website.'})).status,404);
 a.equal((await request('/api/scopeguard',{action:'assess',brief:{},options:{history:[]}})).status,400);
});
