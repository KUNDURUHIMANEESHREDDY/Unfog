'use strict';
const fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'../..');
if(process.argv.length!==3)throw Error('Usage: node verification/mvp/build-static-demo.cjs NEW_OUTPUT_DIRECTORY');
const out=path.resolve(process.argv[2]);
if(fs.existsSync(out))throw Error('Output must not exist; preserve earlier builds.');
function once(text,old,next){
 if(text.split(old).length!==2)throw Error('Expected exactly one build anchor: '+old.slice(0,90));
 return text.replace(old,next);
}
let html=fs.readFileSync(path.join(root,'index.html'),'utf8');
let app=fs.readFileSync(path.join(root,'app.js'),'utf8');
const guided=process.env.UNFOG_PUBLIC_GUIDED==='1';
if(!guided){
html=once(html,'<script src="modules/clienttwin.cjs"></script>','');
html=once(html,'<script src="modules/ambiguitylab.cjs"></script>','');
html=once(html,'<script src="modules/scopedna-view.js"></script>','');
html=once(html,'<script src="modules/scopeguard-view.js"></script>','');
}

const mode='<select id="mode"><option value="rules">Rule-based (offline)</option><option value="qwen">Qwen (local Ollama)</option></select>';
html=once(html,mode,'<select id="mode" aria-describedby="publicDemoNotice"><option value="rules">Rule-based (offline)</option></select><p id="publicDemoNotice" role="note"><strong>Rule-based MVP preview</strong> — no AI model used. Candidate requirements need human review. Use the local Ollama edition for local AI, or <a href="https://unfog-guided-production.up.railway.app" target="_blank" rel="noopener noreferrer">open Cloud AI (Railway Qwen preview)</a>. Cloud access requires a demo code; your brief is not transferred by this link.</p>');
html=once(html,'<meta charset="utf-8">',"<meta charset=\"utf-8\"><meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'\">");
const anchor="if($('mode').value==='qwen'){if(text.length>12000)";
const start=app.indexOf(anchor),end=app.indexOf('render(Unfog.analyze(text));',start);
if(start<0||end<0||app.indexOf(anchor,start+1)!==-1)throw Error('Qwen branch build anchor changed');
app=app.slice(0,start)+app.slice(end);
app=once(app,'async function run(text){if(busy)return false;',"async function run(text){if(busy)return false;$('mode').value='rules';");
app=once(app,"$('mode').value=p.mode;","$('mode').value='rules';");
if(/fetch\s*\(\s*['"]\/api\/analyze/.test(app))throw Error('Unexpected model API remains in public artifact');
fs.mkdirSync(out,{recursive:false});
fs.mkdirSync(path.join(out,'modules'));
if(guided){require('./build-guided-static.cjs').build(out,html,app);console.log('Built browser-only guided edition: '+out);process.exit(0);}
fs.writeFileSync(path.join(out,'index.html'),html);
fs.writeFileSync(path.join(out,'app.js'),app);
for(const f of ['engine.js','modules/briefcompiler.js'])fs.copyFileSync(path.join(root,f),path.join(out,f));
console.log('Built allowlisted static demo: '+out);