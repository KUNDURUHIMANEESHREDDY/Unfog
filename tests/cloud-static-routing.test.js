'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {createWeb}=require('../deploy/web-ai/server.cjs');
test('static allowlist ignores query strings without exposing private paths',async()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'unfog-route-'));fs.writeFileSync(path.join(root,'release.json'),JSON.stringify({files:{'index.html':'hash','app.js':'hash'}}));fs.writeFileSync(path.join(root,'index.html'),'workspace');fs.writeFileSync(path.join(root,'app.js'),'script');
 const app=createWeb({root,origin:'https://test.invalid',token:'x'.repeat(32)});
 try{await new Promise(r=>app.listen(0,'127.0.0.1',r));const base='http://127.0.0.1:'+app.address().port;
 for(const suffix of ['/','/?utm_source=chatgpt.com','/index.html?v=1']){const r=await fetch(base+suffix);assert.equal(r.status,200);assert.equal(await r.text(),'workspace');}
 assert.equal(await (await fetch(base+'/app.js?v=1')).text(),'script');
 for(const suffix of ['/server.js?x=1','/.git/config?x=1','/api/analyze?x=1','/unknown?x=1'])assert.equal((await fetch(base+suffix)).status,404);
 }finally{await new Promise(r=>app.close(r));fs.rmSync(root,{recursive:true,force:true});}
});