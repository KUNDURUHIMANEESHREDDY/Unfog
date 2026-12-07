'use strict';
const fs=require('node:fs'),path=require('node:path'),{createHash}=require('node:crypto');
const root=path.resolve(__dirname,'../..');
const vendor='verification/mvp/vendor/js-sha256-0.11.1.js';
const read=f=>fs.readFileSync(path.join(root,f),'utf8');
const files=['modules/scopedna.cjs','modules/scopeguard.cjs','modules/dependency-graph.cjs'];
const runtime="\n(function(root){'use strict';\nconst factories=__FACTORIES__;\n const cache=Object.create(null);\n function load(name){\n  if(name==='./briefcompiler'||name==='./briefcompiler.js')return root.BriefCompiler;\n  if(name==='./clienttwin.cjs')return root.ClientTwin;\n  if(name==='./ambiguitylab.cjs')return root.AmbiguityLab;\n  if(name==='node:crypto')return {createHash(algorithm){if(algorithm!=='sha256')throw Error('Unsupported hash');const hash=root.sha256.create();return {update(value){hash.update(new TextEncoder().encode(value));return this;},digest(format){if(format!=='hex')throw Error('Unsupported format');return hash.hex();}};}};\n  const key=name.startsWith('./')?name.slice(2):name;\n  if(!Object.hasOwn(factories,key))throw Error('Unsupported hosted module');\n  if(!cache[key]){const m={exports:{}};cache[key]=m;factories[key](m,m.exports,load);}\n  return cache[key].exports;\n }\n const dna=load('scopedna.cjs'),guard=load('scopeguard.cjs');\n const response=(status,value)=>({ok:status===200,status,json:async()=>JSON.parse(JSON.stringify(value))});\n async function request(url,options){\n  try{\n   if(options.method!=='POST'||typeof options.body!=='string'||options.body.length>500000)return response(400,{error:'Invalid review input'});\n   const b=JSON.parse(options.body);\n   if(url==='/api/scopeguard'&&b.action==='assess'&&b.options&&Array.isArray(b.options.history)&&b.options.history.every(x=>Array.isArray(x?.requirements)&&x.requirements.length<=1000))return response(200,guard.assess(b.brief,b.options));\n   if(url==='/api/scopedna'){\n    if(b.action==='history'&&typeof b.projectId==='string'&&Array.isArray(b.history)&&b.history.every(x=>Array.isArray(x?.requirements)&&x.requirements.length<=1000))return response(200,dna.validateHistory(b.history,b.projectId));\n    if(!Array.isArray(b.brief?.records)||b.brief.records.length>1000||!b.options||typeof b.options!=='object')throw Error('Invalid review');\n    for(const x of [b.baseline,b.options.previous])if(x&&(!Array.isArray(x.requirements)||x.requirements.length>1000))throw Error('Invalid baseline');\n    if(b.action==='baseline')return response(200,dna.createBaseline(b.brief,b.options));\n    if(b.action==='compare')return response(200,dna.compare(b.baseline,b.brief,b.options));\n   }\n  }catch{return response(400,{error:'Invalid review input'});}\n  return response(404,{error:'Unsupported hosted operation'});\n }\n root.UnfogHosted=Object.freeze({request});\n})(globalThis);\n";
function bundle(){
 const sources=files.map(f=>JSON.stringify(path.basename(f))+':function(module,exports,require){\n'+read(f)+'\n}').join(',\n');
 const license=read('verification/mvp/vendor/js-sha256-0.11.1-LICENSE.txt');
 return '/*\n'+license+'\n*/\n'+read(vendor)+'\n'+runtime.replace('__FACTORIES__',()=>'{'+sources+'}');
}
function build(out,html,app){
 if(!html.includes('<script src="app.js"></script>'))throw Error('Missing app script');
 html=html.replace('<script src="app.js"></script>','<script src="hosted-review.js"></script><script src="app.js"></script>');
 html=html.replace('Local workspace','Hosted workspace');
 for(const f of ['clienttwin','ambiguitylab'])html=html.replace('modules/'+f+'.cjs','modules/'+f+'.js');
 html=html.replace('Rule-based MVP preview','Hosted five-module MVP');
 const write=(f,s)=>fs.writeFileSync(path.join(out,f),s);
 write('index.html',html);write('app.js',app);write('hosted-review.js',bundle());
 for(const f of ['engine.js','modules/briefcompiler.js'])fs.copyFileSync(path.join(root,f),path.join(out,f));
 for(const f of ['clienttwin','ambiguitylab'])write('modules/'+f+'.js',read('modules/'+f+'.cjs'));
 for(const [f,route] of [['modules/scopedna-view.js','/api/scopedna'],['modules/scopeguard-view.js','/api/scopeguard']]){
  const src=read(f),anchor="fetch('"+route+"',";if(src.split(anchor).length!==2)throw Error('Review transport anchor changed');
  write(f,src.replace(anchor,"globalThis.UnfogHosted.request('"+route+"',"));
 }
 const manifest={edition:'hosted-rules-only',files:{}};
 for(const f of ['index.html','app.js','hosted-review.js','engine.js','modules/briefcompiler.js','modules/clienttwin.js','modules/ambiguitylab.js','modules/scopedna-view.js','modules/scopeguard-view.js'])manifest.files[f]=createHash('sha256').update(fs.readFileSync(path.join(out,f))).digest('hex');
 write('release.json',JSON.stringify(manifest,null,2)+'\n');
}
module.exports={build,bundle};
