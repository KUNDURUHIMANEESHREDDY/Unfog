'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),http=require('node:http');
const {createServer}=require('../server.js');
test('static allowlist accepts query strings without broadening API or host access',async()=>{
 const s=createServer({port:18079,adapter:{extract(){throw Error('Unexpected inference');}}});
 await new Promise((resolve,reject)=>{s.once('error',reject);s.listen(18079,'127.0.0.1',resolve);});
 const request=(url,method='GET',host='127.0.0.1:18079')=>new Promise((resolve,reject)=>{const req=http.request({hostname:'127.0.0.1',port:18079,path:url,method,headers:{host}},res=>{let body='';res.setEncoding('utf8');res.on('data',x=>body+=x);res.on('end',()=>resolve({status:res.statusCode,body,type:res.headers['content-type']}));});req.on('error',reject);req.end();});
 try{
  for(const url of ['/','/index.html','/?utm_source=chatgpt.com','/index.html?utm_source=chatgpt.com','/index.html?x=%2F..%2Fserver.js']){
   const r=await request(url);assert.equal(r.status,200,url);assert.match(r.body,/Unfog/);assert.match(r.type,/text\/html/);
  }
  const js=await request('/app.js?v=2');assert.equal(js.status,200);assert.match(js.type,/text\/javascript/);
  for(const url of ['/server.js?x=1','/../server.js?x=1','/%2e%2e/index.html?x=1','/api/analyze?x=1','//index.html?x=1'])assert.equal((await request(url)).status,404,url);
  assert.equal((await request('/api/analyze?x=1','POST')).status,404);
  assert.equal((await request('/?x=1','GET','example.com')).status,403);
 }finally{await new Promise(resolve=>s.close(resolve));}
});
