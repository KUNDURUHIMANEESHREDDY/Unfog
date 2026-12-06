'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),crypto=require('node:crypto');
const {blindPacket,adjudicationPacket,preflight,measure}=require('../verification/model-dependencies/pilot-core.cjs');
const sha=b=>crypto.createHash('sha256').update(b).digest('hex');
const manifest=()=>({mode:'synthetic-development',coordinator:'test-coordinator',cases:Array.from({length:5},(_,i)=>({id:'case-'+i,family:'family-'+i,author:'synthetic-author',source:'Client: Maybe include report '+i+'.\r\nClient: Maybe include audit.\r\nClient: Report '+i+' requires audit.',permissionCleared:false,independentlyAuthored:false,provenance:'Synthetic workflow test only'}))});
function labels(c,i){const text='Client: Report '+i+' requires audit.',start=c.source.indexOf(text);return [{kind:'positive',from:'report '+i,expressionKey:'audit:required',evidence:[{span:[start,start+text.length],text}]}];}
function finished(m,id){const p=blindPacket(m,id);p.cases.forEach((c,i)=>{c.labels=labels(c,i);c.completed=true;});return p;}
function bundle(m=manifest()){const a=finished(m,'test-a'),b=finished(m,'test-b'),f=adjudicationPacket(m,a,b,'test-c');f.cases.forEach((c,i)=>{c.labels=labels(c,i);c.completed=true;c.rationale='Synthetic fixture, exact claim comparison only';});return {manifest:m,reviewA:a,reviewB:b,adjudicated:f};}
function frozen(b){const bytes=Buffer.from(JSON.stringify(b));return preflight(bytes,sha(bytes));}
test('blind packets contain only source identity and empty labels, never comparisons',()=>{const p=blindPacket(manifest(),'test-a');assert.equal(p.cases.length,5);assert(p.cases.every(c=>c.labels.length===0&&!c.completed&&!('reviewA' in c)));assert.equal(p.mode,'synthetic-development');});
test('complete adjudicated synthetic bundle yields measured but never admitted output',()=>{const r=measure(frozen(bundle()));assert.equal(r.metrics.positive.tp,5);assert.equal(r.metrics.positive.fp,0);assert.equal(r.metrics.positive.fn,0);assert.equal(r.metrics.evidence.tp,5);assert.equal(r.acceptanceAdmitted,false);assert.equal(r.humanReviewsVerified,0);});
test('incomplete review packet rejected before adjudication',()=>{const m=manifest(),a=blindPacket(m,'test-a');assert.throws(()=>adjudicationPacket(m,a,finished(m,'test-b'),'test-c'),/incomplete/i);});
test('same normalized reviewer or author cannot be adjudicator',()=>{const m=manifest(),a=finished(m,'test-a'),b=finished(m,'test-b');for(const id of ['TEST-A','synthetic-author','test-coordinator'])assert.throws(()=>adjudicationPacket(m,a,b,id),/distinct|author|coordinator/i);});
test('tampered source or evidence span is rejected',()=>{for(const edit of [b=>b.reviewA.cases[0].source+='changed',b=>b.reviewA.cases[0].labels[0].evidence[0].span[0]++]){const b=bundle();edit(b);assert.throws(()=>frozen(b),/source|evidence/i);}});
test('adjudication must bind both submitted reviews and record rationale',()=>{for(const edit of [b=>b.adjudicated.reviewAHash='0'.repeat(64),b=>b.adjudicated.cases[0].rationale='',b=>b.adjudicated.cases[0].reviewA=[]]){const b=bundle();edit(b);assert.throws(()=>frozen(b),/comparison|hash|rationale/i);}});
test('wrong frozen bundle hash rejects',()=>{const bytes=Buffer.from(JSON.stringify(bundle()));assert.throws(()=>preflight(bytes,'0'.repeat(64)),/hash/i);});
test('undersized, duplicate family, duplicate normalized source and unverified permission reject',()=>{for(const edit of [m=>m.cases.pop(),m=>m.cases[1].family=m.cases[0].family,m=>m.cases[1].source=m.cases[0].source,m=>{m.mode='human-pilot'}]){const m=manifest();edit(m);assert.throws(()=>blindPacket(m,'test-a'),/5|family|duplicate|permission/i);}});
test('human mode refuses a known synthetic conversation even with declared permission',()=>{const fs=require('node:fs'),path=require('node:path');const m=manifest();m.mode='human-pilot';m.cases.forEach(c=>{c.permissionCleared=true;c.independentlyAuthored=true;c.provenance='test declaration only';});m.cases[0].source=JSON.parse(fs.readFileSync(path.join(__dirname,'../verification/model-dependencies/fixtures/semantic-research-synthetic.json'))).cases[0].source;assert.throws(()=>blindPacket(m,'test-a'),/development|synthetic/i);});
test('explicit reviewed empty labels are valid but missed claims are counted',()=>{const b=bundle();b.adjudicated.cases[0].labels=[];const r=measure(frozen(b));assert.equal(r.metrics.positive.fp,1);assert.equal(r.metrics.positive.tp,4);});
test('invalid or duplicated logical expressions reject',()=>{for(const expressionKey of ['and(audit:required)','or(audit:required,audit:required)','audit:verified','and(audit:required,']){const b=bundle();b.adjudicated.cases[0].labels[0].expressionKey=expressionKey;assert.throws(()=>frozen(b),/expression/i);}});


test('offline CLI rehearses six cases through independent packet copies, adjudication and frozen scoring',()=>{
 const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),{spawnSync}=require('node:child_process');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'unfog-pilot-development-'));
 const root=path.resolve(__dirname,'..'),cli=path.join(root,'verification/model-dependencies/pilot-cli.cjs');
 const call=(...args)=>spawnSync(process.execPath,[cli,...args],{cwd:root,encoding:'utf8',timeout:15000});
 const ok=(...args)=>{const p=call(...args);assert.equal(p.status,0,p.stderr);return p;};
 const write=(name,obj)=>{const file=path.join(dir,name);fs.writeFileSync(file,JSON.stringify(obj,null,2));return file;};
 const read=file=>JSON.parse(fs.readFileSync(file));
 try{
  const existing=read(path.join(root,'verification/model-dependencies/fixtures/semantic-research-synthetic.json')).cases;
  const ids=['community-print','repair-cafe','library-loans','radio-station','water-monitor','tool-lending'];
  const m={mode:'synthetic-development',coordinator:'sim-coordinator',cases:ids.map((id,i)=>({id,family:'sim-family-'+i,author:'sim-author',source:existing.find(c=>c.id===id).source,provenance:'Existing assistant-authored development fixture only',permissionCleared:false,independentlyAuthored:false}))};
  const manifestPath=write('manifest.json',m),h=sha(fs.readFileSync(manifestPath)),pdir=path.join(dir,'packets');
  ok('prepare',manifestPath,h,'sim-a','sim-b',pdir);
  const aPath=path.join(pdir,'review-a.json'),bPath=path.join(pdir,'review-b.json');
  const a=read(aPath),b=read(bPath);
  assert(a.cases.every(c=>!c.completed&&c.labels.length===0&&!('reviewA' in c)));
  assert(b.cases.every(c=>!c.completed&&c.labels.length===0&&!('reviewB' in c)));
  function ev(c,text){const start=c.source.indexOf(text);assert(start>=0);return {span:[start,start+text.length],text};}
  const manual=c=>{
   if(c.id==='community-print')return [{kind:'positive',from:'print release',expressionKey:'and(or(ink stock:required,paper stock:required),proof:required)',evidence:[ev(c,'Client: Print release requires proof and (paper stock or ink stock).')]}];
   if(c.id==='repair-cafe'){
    const p=[ev(c,'Client: Booking requires identity check.')],n=[ev(c,'Developer: Booking does not depend on identity check.')],evidence=[...p,...n];
    return [{kind:'exact-conflict',from:'booking',expressionKey:'identity check:required',evidence,positiveEvidence:p,negativeEvidence:n},{kind:'logical-review',from:'booking',reason:'entailed-denial',evidence,positiveEvidence:p,negativeEvidence:n}];
   }
   if(c.id==='library-loans')return [{kind:'positive',from:'loan notice',expressionKey:'catalogue:required',evidence:[ev(c,'Client: Loan notice is also called pickup message.'),ev(c,'Client: Pickup message depends on catalogue.')]}];
   if(c.id==='radio-station')return [{kind:'source-review',evidence:[ev(c,'Engineer: It requires music review.')]}];
   if(c.id==='tool-lending')return [{kind:'negative',from:'checkout',expressionKey:'inventory:required',evidence:[ev(c,'Client: Checkout does not depend on inventory.')]}];
   return [];
  };
  for(const p of [a,b])for(const c of p.cases){c.labels=manual(c);c.completed=true;}
  // Deliberate simulated disagreement; these are not human reviews.
  b.cases.find(c=>c.id==='radio-station').labels=[];
  fs.writeFileSync(aPath,JSON.stringify(a));fs.writeFileSync(bPath,JSON.stringify(b));
  const adir=path.join(dir,'adjudication');
  ok('adjudicate',manifestPath,h,aPath,bPath,'sim-c',adir);
  const finalPath=path.join(adir,'adjudicated.json'),f=read(finalPath);
  assert.equal(f.cases.find(c=>c.id==='radio-station').reviewA.length,1);
  assert.equal(f.cases.find(c=>c.id==='radio-station').reviewB.length,0);
  for(const c of f.cases){c.labels=manual(c);c.completed=true;c.rationale='Explicit synthetic rehearsal annotation, not a human decision';}
  fs.writeFileSync(finalPath,JSON.stringify(f));
  const frozenDir=path.join(dir,'frozen');
  ok('freeze',manifestPath,h,aPath,bPath,finalPath,frozenDir);
  const bundlePath=path.join(frozenDir,'bundle.json'),digest=fs.readFileSync(path.join(frozenDir,'sha256.txt'),'utf8').trim();
  const out=path.join(dir,'measurement');ok('score',bundlePath,digest,out);
  const report=read(path.join(out,'report.json'));
  assert.equal(report.cases,6);assert.equal(report.errors,0);assert.equal(report.acceptanceAdmitted,false);assert.equal(report.humanReviewsVerified,0);
  for(const [kind,count] of Object.entries({positive:2,negative:1,'exact-conflict':1,'source-review':1,'logical-review':1,evidence:6})){assert.equal(report.metrics[kind].tp,count,kind);assert.equal(report.metrics[kind].fp,0,kind);assert.equal(report.metrics[kind].fn,0,kind);}
  assert.equal(report.rows.find(c=>c.id==='radio-station').reviewerAgreement.fp,1);
  assert.notEqual(call('score',bundlePath,'0'.repeat(64),path.join(dir,'wrong-hash')).status,0);
  assert(!fs.existsSync(path.join(dir,'wrong-hash')));
  assert.notEqual(call('score',bundlePath,digest,out).status,0);
  assert.notEqual(call('score',bundlePath,digest,path.join(root,'unfog-pilot-forbidden-output')).status,0);
  assert(!fs.existsSync(path.join(root,'unfog-pilot-forbidden-output')));
  const link=path.join(dir,'repo-junction');
  fs.symlinkSync(root,link,process.platform==='win32'?'junction':'dir');
  assert.notEqual(call('score',bundlePath,digest,path.join(link,'unfog-pilot-forbidden-output')).status,0);
  assert(!fs.existsSync(path.join(root,'unfog-pilot-forbidden-output')));
  assert.notEqual(call('prepare',path.join(root,'verification/model-dependencies/fixtures/semantic-research-synthetic.json'),'0'.repeat(64),'sim-a','sim-b',path.join(dir,'repo-input')).status,0);
  assert(!fs.existsSync(path.join(dir,'repo-input')));

 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
