'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path'),{execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'../..');
test('public demo is an allowlisted static rules-only package; local app is unchanged',()=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'unfog-static-build-')),out=path.join(dir,'site');
 try{
  const original=fs.readFileSync(path.join(root,'app.js'));
  execFileSync(process.execPath,[path.join(__dirname,'build-static-demo.cjs'),out],{cwd:root,stdio:'pipe'});
  assert.deepEqual(fs.readdirSync(out).sort(),['app.js','engine.js','index.html','modules']);
  assert.deepEqual(fs.readdirSync(path.join(out,'modules')),['briefcompiler.js']);
  const html=fs.readFileSync(path.join(out,'index.html'),'utf8'),app=fs.readFileSync(path.join(out,'app.js'),'utf8');
  assert.match(html,/Rule-based MVP preview/);
  assert.match(html,/connect-src 'none'/);
  assert.doesNotMatch(html,/<option value="qwen">/);
  assert.doesNotMatch(app,/fetch\(['"]\/api\/analyze/);
  assert.match(app,/function run\(text\)\{if\(busy\)return false;\$\('mode'\)\.value='rules';/);
  assert.deepEqual(fs.readFileSync(path.join(root,'app.js')),original);
  assert.throws(()=>execFileSync(process.execPath,[path.join(__dirname,'build-static-demo.cjs'),out],{cwd:root,stdio:'pipe'}));
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});