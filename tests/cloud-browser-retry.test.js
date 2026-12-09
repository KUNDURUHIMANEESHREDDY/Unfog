'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict');
const {cloudAnalyze}=require('../deploy/web-ai/client-retry.cjs');
test('browser retries proxy startup failures and network resets, preserving source',async()=>{
 let count=0,retries=0,t=0;
 const result=await cloudAnalyze('Build a portal.',{now:()=>t,delay:async(ms)=>{t+=ms},onRetry:()=>retries++,fetchImpl:async(url,opts)=>{assert.equal(url,'/api/analyze');assert.deepEqual(JSON.parse(opts.body),{source:'Build a portal.'});count++;if(count===1)return new Response('proxy',{status:502});if(count===2)throw new TypeError('connection closed');if(count===3)return new Response('timeout',{status:504});return new Response('{}');}});
 assert.equal(result.status,200);assert.equal(count,4);assert.equal(retries,3);assert.equal(t,12000);
});
test('browser never retries model rejection or invalid requests and bounds proxy retries',async()=>{
 for(const status of [400,403,429,503,502]){
  let calls=0;
  const r=await cloudAnalyze('Build a portal.',{delay:async()=>{},fetchImpl:async()=>{calls++;return new Response('{}',{status});}});
  assert.equal(r.status,status);assert.equal(calls,status===502?4:1);
 }
});