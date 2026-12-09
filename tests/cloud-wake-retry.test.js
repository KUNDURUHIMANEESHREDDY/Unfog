'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createWeb}=require('../deploy/web-ai/server.cjs');
test('startup cooldown recovers; only rejected 429 admissions are retried',async()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'unfog-wake-'));fs.writeFileSync(path.join(root,'release.json'),JSON.stringify({files:{}}));
 const token='test-only-token-'.repeat(3),origin='https://test.invalid';let calls=0;
 const app=createWeb({root,origin,token,fetchImpl:async(url,opt)=>{if(url.pathname==='/health')return new Response('{}');calls++;assert.equal(opt.headers.Authorization,'Bearer '+token);if(calls===1)return Response.json({error:'Inference busy'},{status:429});const {source}=JSON.parse(opt.body);return Response.json({mode:'qwen',result:{source}});}});
 try{await new Promise(r=>app.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+app.address().port+'/api/analyze';
 const r=await fetch(url,{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({source:'Build a tool.'})});
 assert.equal(r.status,200);assert.equal(calls,2);assert.equal((await r.json()).result.source,'Build a tool.');
 }finally{await new Promise(r=>app.close(r));fs.rmSync(root,{recursive:true,force:true});}
});