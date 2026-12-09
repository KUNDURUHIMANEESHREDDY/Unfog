'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createWeb}=require('../deploy/web-ai/server.cjs');
async function fixture(fetchImpl,run){
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'unfog-socket-'));fs.writeFileSync(path.join(root,'release.json'),JSON.stringify({files:{}}));
 const origin='https://test.invalid',token='test-only-token-'.repeat(3);
 const app=createWeb({root,origin,token,fetchImpl});
 try{await new Promise(r=>app.listen(0,'127.0.0.1',r));await run(()=>fetch('http://127.0.0.1:'+app.address().port+'/api/analyze',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({source:'Build a tool.'})}));}
 finally{await new Promise(r=>app.close(r));fs.rmSync(root,{recursive:true,force:true});}
}
test('recovers cold-start socket reset then admission cooldown',async()=>{
 let calls=0,health=0;
 await fixture(async(url,opt)=>{
  if(url.pathname==='/health'){health++;return new Response('{}');}
  calls++;if(calls===1)throw new TypeError('fetch failed',{cause:Object.assign(new Error('socket reset'),{code:'UND_ERR_SOCKET'})});
  if(calls===2)return Response.json({error:'busy'},{status:429});
  return Response.json({mode:'qwen',result:{source:JSON.parse(opt.body).source}});
 },async(send)=>{const r=await send();assert.equal(r.status,200);assert.equal(calls,3);assert.equal(health,2);assert.equal((await r.json()).result.source,'Build a tool.');});
});
test('does not retry invalid model output or upstream validation failures',async()=>{
 for(const mode of ['invalid','rejected']){
  let calls=0;
  await fixture(async(url)=>{if(url.pathname==='/health')return new Response('{}');calls++;return mode==='invalid'?Response.json({mode:'qwen',result:{source:'wrong'}}):Response.json({error:'validation failed'},{status:503});},
   async(send)=>{const r=await send();assert.equal(r.status,503);assert.equal(calls,1);});
 }
});