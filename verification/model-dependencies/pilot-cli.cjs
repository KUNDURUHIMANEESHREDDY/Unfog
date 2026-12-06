'use strict';
// Offline coordinator-only tool. Never upload private material or certify consent.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const {blindPacket,adjudicationPacket,preflight,measure}=require('./pilot-core.cjs');
const sha=x=>crypto.createHash('sha256').update(x).digest('hex');
const root=fs.realpathSync(path.resolve(__dirname,'../..'));
function privatePath(p){
 const rel=path.relative(root,p);
 if(rel===''||(!path.isAbsolute(rel)&&rel!=='..'&&!rel.startsWith('..'+path.sep)))throw Error('Private paths must be outside repository');
 for(let d=p;;d=path.dirname(d)){
  if(fs.existsSync(path.join(d,'.git')))throw Error('Private paths must be outside Git worktrees');
  if(path.dirname(d)===d)break;
 }
 return p;
}
function read(file){
 const p=privatePath(fs.realpathSync(file)),stat=fs.statSync(p);
 if(!stat.isFile()||stat.size>32*1024*1024)throw Error('Invalid private input file');
 return fs.readFileSync(p);
}
function json(file){return JSON.parse(read(file));}
function checkedManifest(file,expected){
 const bytes=read(file);
 if(!/^[a-f0-9]{64}$/.test(expected)||sha(bytes)!==expected)throw Error('Manifest hash mismatch');
 return JSON.parse(bytes);
}
function output(dir,files){
 const resolved=path.resolve(dir),parent=fs.realpathSync(path.dirname(resolved));
 const dest=privatePath(path.join(parent,path.basename(resolved)));
 fs.mkdirSync(dest,{mode:0o700}); // existing destination fails; Windows ACLs must be set by coordinator.
 for(const [name,bytes] of Object.entries(files))fs.writeFileSync(path.join(dest,name),bytes,{flag:'wx',mode:0o600});
}
const encode=x=>JSON.stringify(x,null,2)+'\n';
function main(){
 const [cmd,...args]=process.argv.slice(2);
 if(cmd==='prepare'&&args.length===5){
  const [file,hash,a,b,out]=args,m=checkedManifest(file,hash);
  if(a.toLowerCase()===b.toLowerCase())throw Error('Distinct reviewer IDs required');
  const A=blindPacket(m,a),B=blindPacket(m,b);
  output(out,{'review-a.json':encode(A),'review-b.json':encode(B)});
  console.log('Prepared two blank reviewer packets; coordinator distribution required.');
 }else if(cmd==='adjudicate'&&args.length===6){
  const [file,hash,a,b,c,out]=args,m=checkedManifest(file,hash);
  const final=adjudicationPacket(m,json(a),json(b),c);
  output(out,{'adjudicated.json':encode(final)});
  console.log('Prepared adjudication comparisons; independent adjudicator must complete labels.');
 }else if(cmd==='freeze'&&args.length===6){
  const [file,hash,a,b,c,out]=args,m=checkedManifest(file,hash);
  const bytes=Buffer.from(encode({manifest:m,reviewA:json(a),reviewB:json(b),adjudicated:json(c)}));
  const digest=sha(bytes);preflight(bytes,digest);
  output(out,{'bundle.json':bytes,'sha256.txt':digest+'\n'});
  console.log('Structurally validated frozen bundle. SHA256='+digest);
 }else if(cmd==='score'&&args.length===3){
  const [file,hash,out]=args,b=preflight(read(file),hash);
  const paths=['modules/semantic-dependency-research.cjs','modules/dependency-expression-evaluation.cjs','verification/model-dependencies/pilot-core.cjs','verification/model-dependencies/pilot-cli.cjs'];
  const hashes=()=>Object.fromEntries(paths.map(p=>[p,sha(fs.readFileSync(path.join(root,p)))]));
  const before=hashes(),report=measure(b);
  if(JSON.stringify(hashes())!==JSON.stringify(before))throw Error('Candidate changed during scoring');
  output(out,{'report.json':encode({...report,bundleHash:hash,candidateHashes:before})});
  console.log(JSON.stringify({mode:report.mode,cases:report.cases,errors:report.errors,metrics:report.metrics,acceptanceAdmitted:false,humanReviewsVerified:0}));
  if(report.errors)process.exitCode=1;
 }else throw Error('Usage: prepare MANIFEST SHA256 A_ID B_ID NEW_DIR | adjudicate MANIFEST SHA256 A B C_ID NEW_DIR | freeze MANIFEST SHA256 A B FINAL NEW_DIR | score BUNDLE SHA256 NEW_DIR');
}
if(require.main===module){try{main();}catch(e){console.error('Pilot rejected: '+(e.code?'Private file operation failed':e instanceof SyntaxError?'Invalid JSON':e.message));process.exitCode=2;}}
