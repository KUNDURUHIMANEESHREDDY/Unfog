'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
async function waitHealthy(url,deadline,fetchImpl=fetch){
 let reason='unreachable';
 while(Date.now()<deadline){
  try{const r=await fetchImpl(url,{headers:{Connection:'close'},redirect:'error',signal:AbortSignal.timeout(Math.max(1,Math.min(5000,deadline-Date.now())))});await r.text();if(r.ok)return;reason='http_'+r.status;}catch(e){reason=e?.cause?.code||e?.name||'network';}
  await new Promise(r=>setTimeout(r,Math.min(1000,Math.max(0,deadline-Date.now()))));
 }
 console.warn('PRIVATE_READINESS_FAILED '+String(reason).replace(/[^a-zA-Z0-9_-]/g,'').slice(0,60));throw Error('Private readiness timeout');
}
function createWeb({root,origin,token,upstream='http://unfog-inference-gateway.railway.internal:8080',fetchImpl=fetch}){
 if(!origin||!token||token.length<32)throw Error('Missing web security configuration');
 const dest=new URL(upstream);if(dest.protocol!=='http:'||!['unfog-inference-gateway.railway.internal','127.0.0.1'].includes(dest.hostname)||dest.pathname!=='/'||dest.username||dest.password||dest.search||dest.hash)throw Error('Invalid gateway');
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'release.json')));
 const files=new Set([...Object.keys(manifest.files),'release.json']);
 let busy=false,next=0;
 const server=http.createServer(async(req,res)=>{
 const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY'};
 const reply=(status,body)=>{res.writeHead(status,{...headers,'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(body))};
 if(req.method==='GET'&&req.url==='/health')return reply(200,{status:'ok'});
 if(req.method==='GET'){const pathname=req.url.split('?')[0];const name=pathname==='/'?'index.html':pathname.slice(1);if(!files.has(name))return reply(404,{error:'Not found'});const file=path.join(root,name);const mime=name.endsWith('.js')?'text/javascript':name.endsWith('.json')?'application/json':'text/html';res.writeHead(200,{...headers,'Content-Type':mime+'; charset=utf-8'});return res.end(fs.readFileSync(file));}
 if(req.method!=='POST'||req.url!=='/api/analyze')return reply(404,{error:'Not found'});
 if(req.headers.origin!==origin||!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))return reply(403,{error:'Same-origin JSON required'});
 if(busy||Date.now()<next)return reply(429,{error:'Inference busy; retry shortly'});
 if(Number(req.headers['content-length']||0)>80000)return reply(413,{error:'Request too large'});
 busy=true;
 try{let size=0;const chunks=[];for await(const chunk of req){size+=chunk.length;if(size>80000)return reply(413,{error:'Request too large'});chunks.push(chunk);}
 let data;try{data=JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{return reply(400,{error:'Invalid JSON'})}
 if(!data||Object.keys(data).length!==1||typeof data.source!=='string'||!data.source.trim()||data.source.length>12000)return reply(400,{error:'Invalid source'});
 const deadline=Date.now()+155000;let r,raw,checkReady=true;
 // Cloud wake-up can reset an admitted connection. Analysis is read-only;
 // retry only transient transport/admission errors, never invalid model data.
 const transient=new Set(['UND_ERR_SOCKET','ECONNRESET','ECONNREFUSED','EPIPE','UND_ERR_CONNECT_TIMEOUT','ETIMEDOUT']);
 for(let attempt=0;attempt<3;attempt++){
  if(checkReady)await waitHealthy(new URL('/health',dest),Math.min(deadline-1500,Date.now()+55000),fetchImpl);
  try{
   r=await fetchImpl(new URL('/api/analyze',dest),{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json',Connection:'close'},body:JSON.stringify(data),redirect:'error',signal:AbortSignal.timeout(Math.max(1,Math.min(100000,deadline-Date.now())))});
   raw=await r.text();
  }catch(e){
   const code=e?.cause?.code||e?.code;
   if(!transient.has(code)||attempt===2||Date.now()+3000>=deadline)throw e;
   console.warn('PRIVATE_TRANSPORT_RETRY '+code);
   checkReady=true;await new Promise(resolve=>setTimeout(resolve,1250));continue;
  }
  if(r.status!==429||attempt===2||Date.now()+1500>=deadline)break;
  checkReady=false;await new Promise(resolve=>setTimeout(resolve,1250));
 }
 if(!r?.ok){console.warn('PRIVATE_GATEWAY_HTTP '+(r?.status||'unknown'));return reply(r?.status===429?429:503,{error:'AI unavailable; review only'});}
 if(raw.length>2000000)throw Error('Oversized upstream response');
 const result=JSON.parse(raw);if(result.mode!=='qwen'||result.result?.source!==data.source)throw Error('Invalid upstream result');
 return reply(200,result);
 }catch(e){console.warn('WEB_INFERENCE_FAILED '+String(e?.cause?.code||e?.code||e?.name||'unknown').replace(/[^a-zA-Z0-9_-]/g,'').slice(0,60));return reply(503,{error:'AI unavailable; review only'})}finally{busy=false;next=Date.now()+1000;}
 });
 server.requestTimeout=165000;server.headersTimeout=10000;server.maxHeadersCount=40;return server;
}
if(require.main===module)createWeb({root:path.resolve(__dirname,'../../public-ai'),origin:process.env.UNFOG_PUBLIC_ORIGIN,token:process.env.UNFOG_INFERENCE_TOKEN}).listen(Number(process.env.PORT||8080),'::');
module.exports={createWeb};
