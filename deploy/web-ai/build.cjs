'use strict';
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../..'),out=path.resolve(process.argv[2]||'public-ai');
if(fs.existsSync(out))throw Error('Output exists');
function once(s,a,b){if(s.split(a).length!==2)throw Error('Missing unique anchor '+a.slice(0,80));return s.replace(a,()=>b);}
let html=fs.readFileSync(path.join(root,'index.html'),'utf8'),app=fs.readFileSync(path.join(root,'app.js'),'utf8');
const mode='<select id="mode"><option value="rules">Rule-based (offline)</option><option value="qwen">Qwen (local Ollama)</option></select>';
html=once(html,mode,'<select id="mode" aria-describedby="publicDemoNotice"><option value="qwen" selected>Cloud AI - Railway Qwen (preview)</option><option value="rules">Rule-based (offline)</option></select><p id="publicDemoNotice" role="note"><strong>Cloud AI preview.</strong> Cloud analysis sends your brief to Railway. Offline mode stays in your browser. Results require human review.</p>');
html=once(html,'<meta charset="utf-8">',"<meta charset=\"utf-8\"><meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'\">");
app=once(app,"if(!response.ok)throw Error('Local Qwen unavailable or output rejected');","if(response.status===429)throw Error('Cloud AI is busy. Retry analysis in a moment');if(response.status===503)throw Error('Cloud AI could not complete analysis. Retry the request');if(!response.ok)throw Error('Cloud AI request failed (HTTP '+response.status+')');");
app=app.replaceAll('Running local Qwen clause classification.','Running self-hosted Qwen classification...');
app=app.replaceAll('Local Ollama selected. Analyze to check availability.','Cloud AI selected. Analysis runs on Railway.');
app=once(app,"draft:'',mode:'rules',status:","draft:'',mode:'qwen',status:");
app=once(app,"$('error').textContent='Automatic verification did not complete. All extracted candidates require review; nothing is confirmed.';","$('error').textContent=e.message+' - no requirements were confirmed by this attempt.';");

// Hosted presentation only. Reuse the qualified guided workflow and its evidence.
const {cloudAnalyze}=require('./client-retry.cjs');
const cloudRequest="const response=await fetch('/api/analyze',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({source:text}),signal:AbortSignal.timeout(190000)});";
app=once(app,cloudRequest,"const response=await cloudAnalyze(text,{onRetry:()=>{$('modeStatus').textContent='Reconnecting to Cloud AI...';}});");
app=cloudAnalyze.toString()+'\n'+app;
const studioCss=fs.readFileSync(path.join(__dirname,'studio.css'),'utf8');
html=once(html,'</style></head>',studioCss+'\n</style></head>');
html=once(html,'What happens next?','Review workflow');
html=once(html,'Unfog separates what the client explicitly requests from assumptions and unanswered decisions.','Identify commitments, resolve open questions, and review change requests before work begins.');
html=once(html,'Unfog analyzes your submitted brief. Review the actual requirements, clarify decisions and compare scope changes. Nothing is automatically approved.','<ol class="studio-flow"><li><b>Extract</b> Requirements with source evidence</li><li><b>Clarify</b> Missing and ambiguous decisions</li><li><b>Compare</b> Scope changes against a baseline</li><li><b>Deliver</b> Export the reviewed brief and risks</li></ol>');
html=once(html,'Offline rules stay in your browser. Qwen mode sends text only to the local server and Ollama. Review all results.','Cloud analysis sends the brief to Railway. Offline mode stays in your browser.');
html=once(html,'Analyzing with the local model','Analyzing with Cloud AI');
html=once(html,'Offline rules selected.</p>','Cloud AI selected.</p>');
html=once(html,'Try example','Load sample brief');
html=once(html,'Original client request</h2>','Client brief <span class="studio-kicker">EDITABLE SOURCE</span></h2>');
html=once(html,'Original message</label>','Paste an email, meeting note or client request</label>');
html=once(html,'Cloud AI - Railway Qwen (preview)','Cloud AI ? Qwen');
html=once(html,'<strong>Cloud AI preview.</strong> Cloud analysis sends your brief to Railway. Offline mode stays in your browser. Results require human review.','<strong>Railway-hosted Qwen</strong> ? No account required. Results are evidence-linked candidates for review.');
app=once(app,'Start with the client brief','Turn client requests into clear scope');
app=once(app,'Turn an unstructured request into clear requirements, one step at a time.','Capture the source, expose uncertain commitments, and produce a reviewable project scope.');
app=once(app,'See what the client actually requested','Review the extracted requirements');
app=once(app,'Event booking website','Northstar Retail ? Fictional demo');
const example=JSON.stringify("Hi team,\n\nWe need a retailer portal for Northstar, replacing our spreadsheet order process. Retailers must browse the wholesale catalog. Retailers must submit purchase orders. Staff must export order reports.\n\nOur launch budget is INR 180000. The deadline is 2027-02-15. Make it modern. The client will supply product descriptions and photos.\n\nMaybe include online payments. No mobile app is included.\n\nThanks.");
app=once(app,app.match(/const guidedSample="(?:[^"\\]|\\.)*";/)[0],'const guidedSample='+example+';');
app=app.replaceAll('Self-hosted Qwen selected. Demo access code required.','Cloud AI selected. Analysis runs on Railway.');

fs.mkdirSync(out);fs.mkdirSync(path.join(out,'modules'));
require('../../verification/mvp/build-guided-static.cjs').build(out,html,app);
const mp=path.join(out,'release.json'),m=JSON.parse(fs.readFileSync(mp));m.edition='hosted-experimental-ai';fs.writeFileSync(mp,JSON.stringify(m,null,2)+'\n');
