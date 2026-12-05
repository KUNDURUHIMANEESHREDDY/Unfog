const test=require('node:test');const assert=require('node:assert/strict');const http=require('node:http');const {createServer}=require('../server');
function call(server,{method='POST',url='/api/analyze',host,origin,body='{"source":"Build a repair intake form."}',type='application/json'}={}){const port=server.address().port;const local=`127.0.0.1:${port}`;return new Promise((resolve,reject)=>{const req=http.request({host:'127.0.0.1',port,path:url,method,headers:{Host:host||local,Origin:origin||`http://${local}`,'Content-Type':type}},res=>{let s='';res.on('data',x=>s+=x);res.on('end',()=>resolve({status:res.statusCode,body:s}));});req.on('error',reject);req.end(method==='POST'?body:undefined);});}
test('local server API routes, origin restrictions, bad input and upstream failure',async()=>{const port=18083;let fail=false;const adapter={async extract(source){if(fail)throw Error('offline');return {model:'qwen-test-mock',elapsedMs:1,proposed:1,reviewed:1,records:[{field:'Deliverable',status:'confirmed',evidence:'repair intake form',span:[8,26],question:null}]};}};const server=createServer({port,adapter});await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});try{const valid=await call(server);assert.equal(valid.status,200);const output=JSON.parse(valid.body);assert.equal(output.mode,'qwen');assert.equal(output.result.checklist[0],'repair intake form');assert.equal((await call(server,{host:'evil.example'})).status,403);assert.equal((await call(server,{origin:'https://evil.example'})).status,403);assert.equal((await call(server,{type:'text/plain'})).status,403);assert.equal((await call(server,{body:'not json'})).status,400);assert.equal((await call(server,{body:'{"source":""}'})).status,400);assert.equal((await call(server,{method:'GET',url:'/server.js'})).status,404);fail=true;assert.equal((await call(server)).status,503);}finally{await new Promise(r=>server.close(r));}});

test('ScopeDNA local review and comparison require same-origin JSON and preserve proposed scope',async()=>{
 const {analyze}=require('../engine'),port=18084;
 const server=createServer({port,adapter:{async extract(){throw Error('ScopeDNA must not invoke model');}}});
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});
 const post=(body,other={})=>call(server,{url:'/api/scopedna',body:JSON.stringify(body),...other});
 try{
  const a=analyze('Build a website. Include notifications.');
  const options={projectId:'p1',reviewedRecordIds:a.confirmed.map(r=>r.id),reviewedBy:'test-reviewer',reviewedAt:'2026-12-05T12:00:00Z'};
  const input={action:'baseline',brief:a,options};
  assert.equal((await post(input,{origin:'https://evil.example'})).status,403);
  assert.equal((await post(input,{host:'evil.example'})).status,403);
  assert.equal((await post(input,{type:'text/plain'})).status,403);
  assert.equal((await post({...input,options:{...options,reviewedRecordIds:[]}})).status,400);
  const saved=await post(input);assert.equal(saved.status,200);const baseline=JSON.parse(saved.body);
  const history={action:'history',projectId:'p1',history:[baseline]};
  assert.equal((await post(history,{origin:'https://evil.example'})).status,403);
  const restored=await post(history);assert.equal(restored.status,200);assert.deepEqual(JSON.parse(restored.body),[baseline]);
  assert.equal((await post({...history,projectId:'p2'})).status,400);
  assert.equal((await post({...history,history:[{...baseline,fingerprint:'bad'}]})).status,400);
  assert.equal((await post({...history,history:[baseline,baseline]})).status,400);
  const brief=analyze('Build a website.');
  const compare={action:'compare',brief,baseline,options:{projectId:'p1',completeRevision:true}};
  const result=await post(compare);assert.equal(result.status,200);
  const data=JSON.parse(result.body);assert.equal(data.removals.length,1);assert.equal(data.removals[0].status,'proposed');
  assert.equal((await post({...compare,options:{projectId:'other'}})).status,400);
  assert.equal((await post({...compare,baseline:{...baseline,fingerprint:'bad'}})).status,400);
  assert.equal((await post({action:'unknown'})).status,400);
  assert.equal((await post({...input,brief:{...a,records:Array(1001).fill(a.records[0])}})).status,400);
  const script=await call(server,{method:'GET',url:'/modules/scopedna-view.js'});assert.equal(script.status,200);
  assert.equal((await call(server,{method:'GET',url:'/modules/scopedna.cjs'})).status,404);
 }finally{await new Promise(r=>server.close(r));}
});

test('ScopeGuard loopback endpoint recomputes advisory findings and cannot approve',async()=>{
 const {analyze,reviewOnly}=require('../engine'),{createBaseline}=require('../modules/scopedna.cjs'),port=18085;
 const server=createServer({port,adapter:{async extract(){throw Error('No model call allowed');}}});
 await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(port,'127.0.0.1',resolve);});
 const post=(body,other={})=>call(server,{url:'/api/scopeguard',body:JSON.stringify(body),...other});
 try{
  const b=analyze('Build a website. Include notifications.');
  const baseline=createBaseline(b,{projectId:'p1',reviewedRecordIds:b.confirmed.map(r=>r.id),reviewedBy:'test-reviewer',reviewedAt:'2026-12-05T12:00:00Z'});
  const input={action:'assess',brief:analyze('Build a website.'),options:{projectId:'p1',history:[baseline],completeRevision:true}};
  assert.equal((await post(input,{origin:'https://evil.example'})).status,403);
  assert.equal((await post(input,{host:'evil.example'})).status,403);
  assert.equal((await post(input,{type:'text/plain'})).status,403);
  const response=await post(input);assert.equal(response.status,200);
  const result=JSON.parse(response.body);assert.equal(result.approvalAutomation,'locked');
  assert(result.risks.some(r=>r.kind==='scope-removal'&&r.evidence.some(e=>e.source==='baseline')));
  assert.equal((await post({...input,action:'approve'})).status,400);
  assert.equal((await post({...input,options:{...input.options,projectId:'other'}})).status,400);
  assert.equal((await post({...input,options:{...input.options,history:[{...baseline,fingerprint:'bad'}]}})).status,400);
  const failed=await post({...input,brief:reviewOnly('Build a website.')});assert.equal(failed.status,200);
  assert.equal(JSON.parse(failed.body).status,'unavailable');assert.deepEqual(JSON.parse(failed.body).risks,[]);
  assert.equal((await call(server,{method:'GET',url:'/modules/scopeguard-view.js'})).status,200);
  assert.equal((await call(server,{method:'GET',url:'/modules/scopeguard.cjs'})).status,404);
 }finally{await new Promise(r=>server.close(r));}
});
