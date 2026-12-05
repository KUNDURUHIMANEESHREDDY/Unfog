'use strict';
const fs=require('node:fs'),os=require('node:os'),path=require('node:path'),assert=require('node:assert/strict'),{spawn}=require('node:child_process'),{createServer}=require('./server');
const sleep=ms=>new Promise(r=>setTimeout(r,ms)),K='unfog.workspace.v1',C='unfog.workspace.consent.v1';
const edgePath=path.join(process.env['ProgramFiles(x86)']||'C:\\Program Files (x86)','Microsoft','Edge','Application','msedge.exe');
const report={scope:'actual Unfog v0.18 candidate, native Windows Edge headless isolated profiles, actual Ollama, no storage or clipboard mocks',trials:[]};
async function until(f,ms=10000){let last;const end=Date.now()+ms;while(Date.now()<end){try{if(await f())return;}catch(e){last=e.message;}await sleep(100);}throw Error('Condition timed out'+(last?': '+last:''));}
async function trial(i){
 const port=18100+i,url='http://127.0.0.1:'+port+'/',profile=fs.mkdtempSync(path.join(os.tmpdir(),'unfog-v018-')),sockets=[];const r={trial:i,storage:'not run',qwen:'not run',clipboard:'not run',errors:[],steps:[],dialogs:[]};let server,edge;
 const step=label=>{r.steps.push(label);console.log('T'+i+' '+label);};
 async function connect(ws){const s=new WebSocket(ws);sockets.push(s);await new Promise((resolve,reject)=>{s.onopen=resolve;s.onerror=reject;});let id=0;const pending=new Map();const call=(method,params={})=>new Promise((resolve,reject)=>{const seq=++id;const timer=setTimeout(()=>{pending.delete(seq);reject(Error(method+' timeout'));},12000);pending.set(seq,[resolve,reject,timer]);s.send(JSON.stringify({id:seq,method,params}));});s.onmessage=e=>{const v=JSON.parse(e.data);if(v.method==='Page.javascriptDialogOpening'){r.dialogs.push(v.params.message);call('Page.handleJavaScriptDialog',{accept:false}).catch(()=>{});return;}if(!pending.has(v.id))return;const [resolve,reject,timer]=pending.get(v.id);pending.delete(v.id);clearTimeout(timer);v.error?reject(Error(JSON.stringify(v.error))):resolve(v.result);};const ev=async(expression,userGesture=false)=>{const x=await call('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true,userGesture});if(x.exceptionDetails)throw Error(x.exceptionDetails.exception?.description||x.exceptionDetails.text);return x.result.value;};await call('Page.enable');return{call,ev};}
 const field=(b,id,prop='value')=>b.ev('document.getElementById('+JSON.stringify(id)+')['+JSON.stringify(prop)+']');
 const fill=(b,id,value)=>b.ev('(()=>{const e=document.getElementById('+JSON.stringify(id)+');e.value='+JSON.stringify(value)+';e.dispatchEvent(new Event("input",{bubbles:true}));e.dispatchEvent(new Event("change",{bubbles:true}));})()');
 const click=(b,id)=>b.ev('document.getElementById('+JSON.stringify(id)+').click()');
 const stored=b=>b.ev('localStorage.getItem('+JSON.stringify(K)+')');
 const consent=b=>b.ev('localStorage.getItem('+JSON.stringify(C)+')');
 const ready=b=>until(()=>b.ev('location.href==='+JSON.stringify(url)+' && document.readyState==="complete" && typeof Unfog!=="undefined" && typeof currentProject==="function"'));
 const reload=async b=>{const stamp=await b.ev('performance.timeOrigin');await b.call('Page.reload');await until(()=>b.ev('performance.timeOrigin!=='+stamp+' && document.readyState==="complete" && typeof Unfog!=="undefined"'));await ready(b);};
 const nativeClick=async(b,id)=>{await b.call('Page.bringToFront');await b.ev('document.getElementById('+JSON.stringify(id)+').scrollIntoView({block:"center",behavior:"instant"})');await sleep(150);const box=await b.ev('(()=>{const e=document.getElementById('+JSON.stringify(id)+'),r=e.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;return{x,y,hit:e.contains(document.elementFromPoint(x,y))};})()');if(!box.hit)throw Error('Copy button obscured or outside viewport');await b.call('Input.dispatchMouseEvent',{type:'mousePressed',button:'left',clickCount:1,x:box.x,y:box.y});await b.call('Input.dispatchMouseEvent',{type:'mouseReleased',button:'left',clickCount:1,x:box.x,y:box.y});};
 try{
  server=createServer({port});await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});
  edge=spawn(edgePath,['--headless=new','--remote-debugging-port=0','--user-data-dir='+profile,'--no-first-run','--window-size=1440,1000','about:blank'],{stdio:'ignore'});
  let debug;await until(()=>{debug=fs.readFileSync(path.join(profile,'DevToolsActivePort'),'utf8').split(/\r?\n/)[0];return !!debug;},15000);
  const targets=async()=>await(await fetch('http://127.0.0.1:'+debug+'/json/list')).json();
  const b=await connect((await targets()).find(t=>t.type==='page').webSocketDebuggerUrl);
  await b.call('Page.navigate',{url});await ready(b);step('native page ready');
  try{
   assert.equal(await stored(b),null);assert.equal(await consent(b),null);assert.equal(await field(b,'persistWorkspace','checked'),false);
   await fill(b,'projectName','Native test '+i);await click(b,'example');await click(b,'analyze');await until(()=>b.ev('!document.getElementById("results").hidden'));await click(b,'tab-brief');
   const draft=(await field(b,'draft'))+'\nNative test revision '+i;await fill(b,'draft',draft);await sleep(300);assert.equal(await stored(b),null);step('consent default off');
   await click(b,'persistWorkspace');await until(async()=>await consent(b)==='yes'&&!!await stored(b));await sleep(350);await reload(b);assert.equal(await field(b,'draft'),draft);assert.equal(await field(b,'persistWorkspace','checked'),true);step('reload restores exact draft');
   const raw=await stored(b);const target=await b.call('Target.createTarget',{url});let t;await until(async()=>{t=(await targets()).find(x=>x.id===target.targetId);return !!t;});const b2=await connect(t.webSocketDebuggerUrl);await ready(b2);assert.equal(await field(b2,'draft'),draft);await sleep(300);await b.call('Target.closeTarget',{targetId:target.targetId});await sleep(400);assert.equal(await stored(b),raw);assert.equal(await field(b,'persistWorkspace','checked'),true);step('read-only second tab does not rewrite storage');
   const target3=await b.call('Target.createTarget',{url});let t3;await until(async()=>{t3=(await targets()).find(x=>x.id===target3.targetId);return !!t3;});const b3=await connect(t3.webSocketDebuggerUrl);await ready(b3);const newer=draft+'\nSecond-tab edit';await fill(b3,'draft',newer);await until(async()=>await field(b,'persistWorkspace','checked')===false&&await stored(b)!==raw);assert.equal(await field(b3,'persistWorkspace','checked'),true);step('stale writer paused by cross-tab change');
   await fill(b,'draft',draft+'\nStale edit');await sleep(350);assert((await stored(b)).includes('Second-tab edit'));assert(!(await stored(b)).includes('Stale edit'));
   await click(b3,'persistWorkspace');await until(async()=>await stored(b3)===null&&await consent(b3)===null);await b.call('Target.closeTarget',{targetId:target3.targetId});await sleep(350);assert.equal(await stored(b),null);assert.equal(await consent(b),null);await reload(b);assert.equal(await field(b,'request'),'');assert.equal(await field(b,'persistWorkspace','checked'),false);step('opt-out clears keys and stale tab cannot resurrect workspace');r.storage='passed';
  }catch(e){r.storage='failed';r.errors.push('storage: '+e.message);}
  try{
   // Reload on the same isolated origin to avoid edited-draft confirmation from an earlier failed check.
   await b.ev('localStorage.removeItem('+JSON.stringify(C)+');localStorage.removeItem('+JSON.stringify(K)+')');await reload(b);
   const source='We need a repair intake form with serial number, issue description and return condition. Deadline is 2027-11-20. That deadline was withdrawn.';
   await fill(b,'mode','qwen');await fill(b,'request',source);await click(b,'analyze');await until(async()=>!(await field(b,'analyze','disabled'))&&/Qwen clause classification/.test(await field(b,'modeStatus','textContent')),190000);
   assert.match(await field(b,'modeStatus','textContent'),/qwen3.5:0.8b/);const evidence=await field(b,'evidence','textContent');for(const x of ['repair intake form','serial number','issue description','return condition'])assert(evidence.includes(x),x);
   await click(b,'tab-brief');assert.match(await field(b,'draft'),/Qwen source-clause candidates/);r.qwen='passed';r.qwenStatus=await field(b,'modeStatus','textContent');step('real browser-server-Qwen render');
  }catch(e){r.qwen='failed';r.errors.push('qwen: '+e.message);}
  try{
   await b.call('Page.bringToFront');await b.call('Browser.grantPermissions',{origin:url.slice(0,-1),permissions:['clipboardReadWrite','clipboardSanitizedWrite']});await click(b,'tab-brief');
   const draft=(await field(b,'draft'))+'\nNative clipboard audit '+i;await fill(b,'draft',draft);
   await nativeClick(b,'copyDraft');await until(()=>b.ev('document.getElementById("toast").textContent==="Copied to clipboard"'),5000);
   const norm=s=>s.replace(/\r\n/g,'\n');let equal=false;try{equal=norm(await b.ev('navigator.clipboard.readText()',true))===norm(draft);}catch{}
   if(!equal){await b.ev('(()=>{const t=document.createElement("textarea");t.id="native-paste-probe";document.body.append(t);t.focus();})()');await b.call('Input.dispatchKeyEvent',{type:'rawKeyDown',key:'v',code:'KeyV',windowsVirtualKeyCode:86,modifiers:2});await b.call('Input.dispatchKeyEvent',{type:'keyUp',key:'v',code:'KeyV',windowsVirtualKeyCode:86,modifiers:2});await sleep(150);equal=norm(await field(b,'native-paste-probe'))===norm(draft);await b.ev('document.getElementById("native-paste-probe").remove()');}
   assert(equal,'Native clipboard payload mismatch');r.clipboard='passed';step('exact native clipboard payload');
  }catch(e){r.clipboard='failed';r.errors.push('clipboard: '+e.message);}
  await b.call('Browser.close').catch(()=>{});
 }catch(e){r.errors.push('setup: '+e.message);}
 finally{for(const s of sockets)try{s.close()}catch{};edge?.kill();server?.closeAllConnections();server?.close();report.trials.push(r);console.log(JSON.stringify({trial:i,storage:r.storage,qwen:r.qwen,clipboard:r.clipboard,errors:r.errors,dialogs:r.dialogs}));fs.writeFileSync(path.join(__dirname,'native-v018-results.json'),JSON.stringify(report,null,2));}
}
(async()=>{for(let i=1;i<=3;i++)await trial(i);report.summary={storage:report.trials.filter(r=>r.storage==='passed').length,qwen:report.trials.filter(r=>r.qwen==='passed').length,clipboard:report.trials.filter(r=>r.clipboard==='passed').length,total:3};fs.writeFileSync(path.join(__dirname,'native-v018-results.json'),JSON.stringify(report,null,2));console.log('FINAL '+JSON.stringify(report.summary));process.exit(Object.values(report.summary).every(n=>n===3)?0:1)})().catch(e=>{console.error(e);process.exit(2)});
