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
html=once(html,'<script src="modules/clienttwin.cjs"></script>','');
const mode='<select id="mode"><option value="rules">Rule-based (offline)</option><option value="qwen">Qwen (local Ollama)</option></select>';
html=once(html,mode,'<select id="mode" aria-describedby="publicDemoNotice"><option value="rules">Rule-based (offline)</option></select><p id="publicDemoNotice" role="note"><strong>Rule-based MVP preview</strong> — no AI model used. Candidate requirements need human review. Use the local Ollama edition for AI analysis.</p>');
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
fs.writeFileSync(path.join(out,'index.html'),html);
fs.writeFileSync(path.join(out,'app.js'),app);
for(const f of ['engine.js','modules/briefcompiler.js'])fs.copyFileSync(path.join(root,f),path.join(out,f));
console.log('Built allowlisted static demo: '+out);