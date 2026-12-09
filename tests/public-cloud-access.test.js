'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createWeb}=require('../deploy/web-ai/server.cjs');
test('public cloud access requires no demo code, keeps private token and request guards',async()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'unfog-public-'));fs.writeFileSync(path.join(root,'release.json'),JSON.stringify({files:{}}));
 const token='test-only-token-'.repeat(3),origin='https://test.invalid';let calls=0;
 assert.throws(()=>createWeb({root,origin,token:''}));
 const app=createWeb({root,origin,token,fetchImpl:async(url,opt)=>{if(url.pathname==='/health')return new Response('{}');calls++;assert.equal(opt.headers.Authorization,'Bearer '+token);const {source}=JSON.parse(opt.body);return Response.json({mode:'qwen',result:{source}});}});
 try{await new Promise(r=>app.listen(0,'127.0.0.1',r));const url='http://127.0.0.1:'+app.address().port+'/api/analyze';
 const send=(body,orig=origin)=>fetch(url,{method:'POST',headers:{Origin:orig,'Content-Type':'application/json'},body:JSON.stringify(body)});
 assert.equal((await send({source:'Build a tool.'},'https://other.invalid')).status,403);
 assert.equal((await send({source:'Build a tool.'})).status,200);
 assert.equal(calls,1);assert.equal((await send({source:'Build a tool.'})).status,429);
 await new Promise(r=>setTimeout(r,1050));
 assert.equal((await send({source:'x'.repeat(12001)})).status,400);assert.equal(calls,1);
 }finally{await new Promise(r=>app.close(r));fs.rmSync(root,{recursive:true,force:true});}
});
