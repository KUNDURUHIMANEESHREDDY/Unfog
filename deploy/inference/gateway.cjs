'use strict';
const http=require('node:http'),crypto=require('node:crypto');
const {createClauseAdapter}=require('../../modules/qwen-clause-llama-candidate.cjs');
const Unfog=require('../../engine');
const model='qwen2.5:0.5b-instruct-q4_0';
async function waitHealthy(url,deadline,fetchImpl=fetch){
 let reason='unreachable';
 while(Date.now()<deadline){
  try{const r=await fetchImpl(url,{headers:{Connection:'close'},redirect:'error',signal:AbortSignal.timeout(Math.max(1,Math.min(5000,deadline-Date.now())))});await r.text();if(r.ok)return;reason='http_'+r.status;}catch(e){reason=e?.cause?.code||e?.name||'network';}
  await new Promise(r=>setTimeout(r,Math.min(1000,Math.max(0,deadline-Date.now()))));
 }
 console.warn('PRIVATE_READINESS_FAILED '+String(reason).replace(/[^a-zA-Z0-9_-]/g,'').slice(0,60));throw Error('Private readiness timeout');
}

function createGateway({token,endpoint='http://unfog-llama.railway.internal:8080',modelToken,fetchImpl=fetch,ready=()=>true}={}){
 if(typeof token!=='string'||token.length<32)throw Error('Inference token missing or too short');
 if(typeof modelToken!=='string'||modelToken.length<32)throw Error('Private model token missing');
 const upstream=new URL(endpoint);
 if(upstream.protocol!=='http:'||upstream.username||upstream.password||upstream.pathname!=='/'||upstream.search||upstream.hash||!['127.0.0.1','unfog-llama.railway.internal'].includes(upstream.hostname))throw Error('Invalid private inference endpoint');
 const expected=Buffer.from('Bearer '+token);
 const auth=x=>{const b=Buffer.from(typeof x==='string'?x:'');return b.length===expected.length&&crypto.timingSafeEqual(b,expected)};
 let busy=false,next=0;
 const adapter=createClauseAdapter({model,timeoutMs:90000,fetchImpl:async(_,opt)=>{
  const p=JSON.parse(opt.body);
  await waitHealthy(new URL('/health',upstream),Date.now()+30000,fetchImpl);
  const r=await fetchImpl(new URL('/v1/chat/completions',upstream),{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+modelToken,Connection:'close'},body:JSON.stringify({model:'qwen2.5-0.5b-instruct-q4_0.gguf',messages:p.messages,temperature:0,max_tokens:1024,response_format:{type:'json_object',schema:p.format},stream:false}),signal:opt.signal,redirect:'error'});
  if(!r.ok){console.warn('PRIVATE_MODEL_HTTP '+r.status);throw Error('Model unavailable');}
  const raw=await r.text();if(raw.length>100000)throw Error('Model response too large');
  const j=JSON.parse(raw),c=j.choices?.[0];
  if(!c||c.finish_reason!=='stop'||typeof c.message?.content!=='string')throw Error('Incomplete model result');
  return new Response(JSON.stringify({message:{content:c.message.content},done_reason:'stop'}),{status:200});
 }});
 const server=http.createServer(async(req,res)=>{
  const reply=(status,body)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'"});res.end(JSON.stringify(body))};
  if(req.method==='GET'&&req.url==='/health')return reply(ready()?200:503,{status:ready()?'ok':'starting'});
  if(req.method!=='POST'||req.url!=='/api/analyze')return reply(404,{error:'Not found'});
  if(!auth(req.headers.authorization))return reply(401,{error:'Unauthorized'});
  if(!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))return reply(415,{error:'JSON required'});
  if(busy||Date.now()<next)return reply(429,{error:'Inference busy'});
  if(Number(req.headers['content-length']||0)>80000)return reply(413,{error:'Request too large'});
  busy=true;next=Date.now()+1000;
  try{
   let size=0;const chunks=[];for await(const c of req){size+=c.length;if(size>80000){reply(413,{error:'Request too large'});return;}chunks.push(c)}
   let b;try{b=JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{return reply(400,{error:'Invalid JSON'})}
   if(!b||Object.keys(b).length!==1||typeof b.source!=='string'||!b.source.trim()||b.source.length>12000)return reply(400,{error:'Invalid source'});
   const r=await adapter.extract(b.source);
   if(r.records.some(x=>!Array.isArray(x.span)||x.span.length!==2||!x.span.every(Number.isInteger)||x.span[0]<0||x.span[1]>b.source.length||x.span[1]<=x.span[0]||b.source.slice(...x.span)!==x.evidence))throw Error('Evidence mismatch');
   return reply(200,{mode:'qwen',model:r.model,elapsedMs:r.elapsedMs,proposed:r.proposed,classification:{modelCalls:r.modelCalls,modelClassified:r.modelClassified,deterministicResolved:r.deterministicResolved},result:{...Unfog.analyze(b.source,r.records),model:r.model},experimental:true});
  }catch(e){console.warn('INFERENCE_FAILED '+String(e?.cause?.code||e?.code||e?.name||'unknown').replace(/[^a-zA-Z0-9_-]/g,'').slice(0,60));return reply(503,{error:'Automatic verification incomplete; review only'})}
  finally{busy=false;next=Date.now()+1000;}
 });
 server.requestTimeout=100000;server.headersTimeout=10000;server.maxHeadersCount=32;return server;
}
if(require.main===module){
 const token=process.env.UNFOG_INFERENCE_TOKEN, endpoint=process.env.UNFOG_LLAMA_URL, modelToken=process.env.UNFOG_MODEL_TOKEN, port=Number(process.env.PORT||8080);
 let isReady=process.env.UNFOG_STARTUP_PROBE!=='1';
 const server=createGateway({token,endpoint,modelToken,ready:()=>isReady});
 server.listen(port,'::',async()=>{
  if(process.env.UNFOG_STARTUP_PROBE!=='1')return;
  const source='Create a workshop booking portal. Visitors must receive booking receipts. The client will supply workshop descriptions. Payments might be added later.';
  const until=Date.now()+120000;
  while(Date.now()<until){
   try{
    const res=await fetch('http://127.0.0.1:'+port+'/api/analyze',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({source}),signal:AbortSignal.timeout(90000)});
    const x=await res.json();
    if(res.ok&&x.classification?.modelCalls>0&&x.result?.source===source&&x.result?.confirmed?.length>=3){isReady=true;console.log('UNFOG_PRIVATE_GATEWAY_LIVE_PASS modelCalls='+x.classification.modelCalls+' elapsedMs='+x.elapsedMs);return;}
   }catch{}
   await new Promise(r=>setTimeout(r,2000));
  }
  console.error('UNFOG_PRIVATE_GATEWAY_LIVE_FAILED');process.exit(1);
 });
}
module.exports={createGateway};
