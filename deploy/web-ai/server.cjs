'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
async function waitHealthy(url,deadline,fetchImpl=fetch){
 let reason='unreachable';
 while(Date.now()<deadline){
  try{const r=await fetchImpl(url,{headers:{Connection:'close'},redirect:'error',signal:AbortSignal.timeout(Math.max(1,Math.min(5000,deadline-Date.now())))});await r.text();if(r.ok)return;reason='http_'+r.status;}catch(e){reason=e?.cause?.code||e?.name||'network';}
  await new Promise(r=>setTimeout(r,Math.min(1000,Math.max(0,deadline-Date.now()))));
 }
 console.warn('PRIVATE_READINESS_FAILED '+String(reason).replace(/[^a-zA-Z0-9_-]/g,'').slice(0,60));throw Error('Private readiness timeout');
}
function createWeb({root,origin,demoCode,token,upstream='http://unfog-inference-gateway.railway.internal:8080',fetchImpl=fetch,limit=100}){
 if(!origin||!demoCode||demoCode.length<16||!token||token.length<32)throw Error('Missing web security configuration');
 const dest=new URL(upstream);if(dest.protocol!=='http:'||!['unfog-inference-gateway.railway.internal','127.0.0.1'].includes(dest.hostname)||dest.pathname!=='/'||dest.username||dest.password||dest.search||dest.hash)throw Error('Invalid gateway');
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'release.json')));
 const files=new Set([...Object.keys(manifest.files),'release.json']);
 const eq=(value,secret)=>{const a=Buffer.from(typeof value==='string'?value:''),b=Buffer.from(secret);return a.length===b.length&&crypto.timingSafeEqual(a,b)};
 let busy=false,next=0,day='',count=0;
 const server=http.createServer(async(req,res)=>{
 const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'};
 const reply=(status,body)=>{res.writeHead(status,{...headers,'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(body))};
 if(req.method==='GET'&&req.url==='/health')return reply(200,{status:'ok'});
 if(req.method==='GET'){const name=req.url==='/'?'index.html':req.url.slice(1);if(!files.has(name))return reply(404,{error:'Not found'});const file=path.join(root,name);const mime=name.endsWith('.js')?'text/javascript':name.endsWith('.json')?'application/json':'text/html';res.writeHead(200,{...headers,'Content-Type':mime+'; charset=utf-8'});return res.end(fs.readFileSync(file));}
 if(req.method!=='POST'||req.url!=='/api/analyze')return reply(404,{error:'Not found'});
 if(req.headers.origin!==origin||!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))return reply(403,{error:'Same-origin JSON required'});
 if(!eq(req.headers['x-unfog-demo-code'],demoCode))return reply(401,{error:'Demo access code required'});
 const today=new Date().toISOString().slice(0,10);if(today!==day){day=today;count=0;}
 if(busy||Date.now()<next||count>=limit)return reply(429,{error:'Inference busy or demo limit reached'});
 if(Number(req.headers['content-length']||0)>80000)return reply(413,{error:'Request too large'});
 busy=true;
 try{let size=0;const chunks=[];for await(const chunk of req){size+=chunk.length;if(size>80000)return reply(413,{error:'Request too large'});chunks.push(chunk);}
 let data;try{data=JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{return reply(400,{error:'Invalid JSON'})}
 if(!data||Object.keys(data).length!==1||typeof data.source!=='string'||!data.source.trim()||data.source.length>12000)return reply(400,{error:'Invalid source'});
 count++;await waitHealthy(new URL('/health',dest),Date.now()+55000,fetchImpl);const r=await fetchImpl(new URL('/api/analyze',dest),{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json',Connection:'close'},body:JSON.stringify(data),redirect:'error',signal:AbortSignal.timeout(100000)});
 if(!r.ok){console.warn('PRIVATE_GATEWAY_HTTP '+r.status);return reply(r.status===429?429:503,{error:'AI unavailable; review only'});}
 const raw=await r.text();if(raw.length>2000000)throw Error('Oversized upstream response');
 const result=JSON.parse(raw);if(result.mode!=='qwen'||result.result?.source!==data.source)throw Error('Invalid upstream result');
 return reply(200,result);
 }catch(e){console.warn('WEB_INFERENCE_FAILED '+String(e?.cause?.code||e?.code||e?.name||'unknown').replace(/[^a-zA-Z0-9_-]/g,'').slice(0,60));return reply(503,{error:'AI unavailable; review only'})}finally{busy=false;next=Date.now()+1000;}
 });
 server.requestTimeout=165000;server.headersTimeout=10000;server.maxHeadersCount=40;return server;
}
if(require.main===module)createWeb({root:path.resolve(__dirname,'../../public-ai'),origin:process.env.UNFOG_PUBLIC_ORIGIN,demoCode:process.env.UNFOG_DEMO_CODE,token:process.env.UNFOG_INFERENCE_TOKEN}).listen(Number(process.env.PORT||8080),'::');
module.exports={createWeb};
