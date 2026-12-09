'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../..'),out=path.resolve(process.argv[2]||'public-ai');
if(fs.existsSync(out))throw Error('Output exists');
function once(s,a,b){if(s.split(a).length!==2)throw Error('Missing unique anchor '+a.slice(0,80));return s.replace(a,()=>b);}
let html=fs.readFileSync(path.join(root,'index.html'),'utf8'),app=fs.readFileSync(path.join(root,'app.js'),'utf8');
const mode='<select id="mode"><option value="rules">Rule-based (offline)</option><option value="qwen">Qwen (local Ollama)</option></select>';
html=once(html,mode,'<select id="mode" aria-describedby="publicDemoNotice"><option value="qwen" selected>Cloud AI - Railway Qwen (preview)</option><option value="rules">Rule-based (offline)</option></select><p id="publicDemoNotice" role="note"><strong>Cloud AI preview.</strong> Cloud analysis sends your brief to Railway. Offline mode stays in your browser. Results require human review.</p>');
html=once(html,'<meta charset="utf-8">',"<meta charset=\"utf-8\"><meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'\">");
app=once(app,"if(!response.ok)throw Error('Local Qwen unavailable or output rejected');","if(!response.ok)throw Error('Hosted Qwen unavailable or output rejected');");
app=app.replaceAll('Running local Qwen clause classification.','Running self-hosted Qwen classification...');
app=app.replaceAll('Local Ollama selected. Analyze to check availability.','Cloud AI selected. Analysis runs on Railway.');
app=once(app,"draft:'',mode:'rules',status:","draft:'',mode:'qwen',status:");
app=once(app,"$('error').textContent='Automatic verification did not complete. All extracted candidates require review; nothing is confirmed.';","$('error').textContent=e.message+' - automatic verification incomplete. Nothing is confirmed; select offline mode to use rules.';");
fs.mkdirSync(out);fs.mkdirSync(path.join(out,'modules'));
require('../../verification/mvp/build-guided-static.cjs').build(out,html,app);
const mp=path.join(out,'release.json'),m=JSON.parse(fs.readFileSync(mp));m.edition='hosted-experimental-ai';fs.writeFileSync(mp,JSON.stringify(m,null,2)+'\n');
