'use strict';
const http=require('node:http'),fs=require('node:fs/promises'),path=require('node:path');
const {createClauseAdapter}=require('./modules/qwen-clause.cjs');
const {createSemanticAdapter}=require('./modules/qwen-semantic.cjs');
const {createAdmissionAdapter}=require('./modules/qwen-admission.cjs');
const {createStructuredAdapter}=require('./modules/qwen-structured.cjs');
const {createStagedAdapter}=require('./modules/qwen-staged.cjs');
const {createBinaryAdapter}=require('./modules/qwen-binary.cjs');
const {createFocusedAdapter}=require('./modules/qwen-focused.cjs');
const createAdapter=()=>{const baseline=process.env.UNFOG_EXPERIMENTAL_SEMANTIC==='1'?createSemanticAdapter():createClauseAdapter();if(process.env.UNFOG_EXPERIMENTAL_FOCUSED==='1')return createFocusedAdapter({baseline});if(process.env.UNFOG_EXPERIMENTAL_BINARY==='1')return createBinaryAdapter({baseline});if(process.env.UNFOG_EXPERIMENTAL_STAGED==='1')return createStagedAdapter({baseline});if(process.env.UNFOG_EXPERIMENTAL_STRUCTURED==='1')return createStructuredAdapter({baseline});return process.env.UNFOG_EXPERIMENTAL_ADMISSION==='1'?createAdmissionAdapter({baseline}):baseline;};const Unfog=require('./engine');const ScopeDNA=require('./modules/scopedna.cjs');const ScopeGuard=require('./modules/scopeguard.cjs');
const routes={'/':'index.html','/index.html':'index.html','/app.js':'app.js','/engine.js':'engine.js','/modules/briefcompiler.js':'modules/briefcompiler.js','/modules/clienttwin.cjs':'modules/clienttwin.cjs','/modules/ambiguitylab.cjs':'modules/ambiguitylab.cjs','/modules/scopedna-view.js':'modules/scopedna-view.js','/modules/scopeguard-view.js':'modules/scopeguard-view.js'};
function createServer({adapter=createAdapter(),port=8000}={}){
 let busy=false;const permittedHosts=new Set([`localhost:${port}`,`127.0.0.1:${port}`]);
 return http.createServer(async(req,res)=>{
  res.setHeader('X-Content-Type-Options','nosniff');res.setHeader('Cache-Control','no-store');
  function json(code,data){res.writeHead(code,{'Content-Type':'application/json; charset=utf-8'});res.end(JSON.stringify(data));}
  if(!permittedHosts.has(req.headers.host))return json(403,{error:'Local host required'});
  const staticPath=req.url.split('?',1)[0];
  if(req.method==='GET'&&Object.hasOwn(routes,staticPath)){try{const data=await fs.readFile(path.join(__dirname,routes[staticPath]));res.writeHead(200,{'Content-Type':/\.(?:cjs|js)$/.test(staticPath)?'text/javascript; charset=utf-8':'text/html; charset=utf-8'});return res.end(data);}catch{return json(404,{error:'File unavailable'});}}
  if(req.method!=='POST'||!['/api/analyze','/api/scopedna','/api/scopeguard'].includes(req.url))return json(404,{error:'Not found'});
  if(req.headers.origin!==`http://${req.headers.host}`||!/^application\/json(?:;|$)/i.test(req.headers['content-type']||''))return json(403,{error:'Same-origin JSON requests only'});
  if(busy)return json(429,{error:'One analysis at a time'});busy=true;
  try{let size=0;const chunks=[];for await(const c of req){size+=c.length;if(size>(req.url==='/api/analyze'?80000:500000)){json(413,{error:'Request too large'});return;}chunks.push(c);}let body;try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'));}catch{return json(400,{error:'Invalid JSON'});}if(req.url==='/api/scopeguard'){
    try{
     if(body?.action!=='assess'||!body.options||typeof body.options!=='object'||!Array.isArray(body.options.history)||body.options.history.some(b=>!Array.isArray(b?.requirements)||b.requirements.length>1000))throw Error('Invalid assessment');
     return json(200,ScopeGuard.assess(body.brief,body.options));
    }catch{return json(400,{error:'Invalid ScopeGuard assessment'});}
   }
   if(req.url==='/api/scopedna'){
    try{
     if(body?.action==='history'){
      if(typeof body.projectId!=='string'||!Array.isArray(body.history)||body.history.some(b=>!Array.isArray(b?.requirements)||b.requirements.length>1000))throw Error('Invalid history');
      return json(200,ScopeDNA.validateHistory(body.history,body.projectId));
     }
     if(!body||!body.brief||!Array.isArray(body.brief.records)||body.brief.records.length>1000||!body.options||typeof body.options!=='object')throw Error('Invalid review input');
     for(const b of [body.baseline,body.options.previous])if(b&&(!Array.isArray(b.requirements)||b.requirements.length>1000))throw Error('Baseline too large or invalid');
     if(body.action==='baseline')return json(200,ScopeDNA.createBaseline(body.brief,body.options));
     if(body.action==='compare')return json(200,ScopeDNA.compare(body.baseline,body.brief,body.options));
     return json(400,{error:'Unknown review operation'});
    }catch{return json(400,{error:'Invalid ScopeDNA review or comparison'});}
   }
   if(!body||typeof body.source!=='string'||!body.source.trim()||body.source.length>12000)return json(400,{error:'Enter 1–12,000 characters for Qwen mode'});
   const output=await adapter.extract(body.source);if(output.admission?.failed||output.semantic?.fallback)throw Error('Verification incomplete');return json(200,{mode:'qwen',model:output.model,elapsedMs:output.elapsedMs,proposed:output.proposed,reviewed:output.reviewed,...(Number.isInteger(output.modelCalls)?{classification:{modelCalls:output.modelCalls,modelClassified:output.modelClassified,deterministicResolved:output.deterministicResolved}}:{}),result:{...Unfog.analyze(body.source,output.records),model:output.model}});
  }catch{return json(503,{error:'Qwen analysis unavailable or invalid; automatic recovery is review-only.'});}finally{busy=false;}
 });
}
if(require.main===module){const port=Number(process.env.UNFOG_PORT||8000);if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Invalid local port');createServer({port}).listen(port,'127.0.0.1',()=>console.log(`Unfog local workspace: http://127.0.0.1:${port}`));}
module.exports={createServer};
