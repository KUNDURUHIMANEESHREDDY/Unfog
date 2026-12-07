'use strict';
// Test-only server: real app, real model endpoint, memory admission before inference.
const os=require('node:os'),fs=require('node:fs');
const {createServer}=require('../../server.js'),{createClauseAdapter}=require('../../modules/qwen-clause.cjs');
const port=Number(process.argv[2]),log=process.argv[3];
if(!Number.isInteger(port)||port<1024||port>65535||!log)throw Error('port and trace required');
const model='qwen3.5:0.8b',minMiB=2000;
const record=x=>fs.appendFileSync(log,JSON.stringify(x)+'\n');
const adapter=createClauseAdapter({model,fetchImpl:async(url,o)=>{
 if(url!=='http://127.0.0.1:11434/api/chat')throw Error('Nonlocal model endpoint');
 const body=JSON.parse(o.body),freeMiB=Math.floor(os.freemem()/1048576);
 if(body.model!==model)throw Error('Unexpected model');
 const info={model,freeMiB,minMiB,ids:body.format.required};
 if(freeMiB<minMiB){record({...info,status:'blocked'});throw Error('Insufficient memory');}
 const started=Date.now();
 try{
  // Release only this test's model after its request; no process termination.
  const response=await fetch(url,{...o,body:JSON.stringify({...body,keep_alive:0})});
  record({...info,status:'response',httpStatus:response.status,elapsedMs:Date.now()-started});
  return response;
 }catch(e){record({...info,status:'error',elapsedMs:Date.now()-started,error:String(e.message)});throw e;}
}});
createServer({adapter,port}).listen(port,'127.0.0.1');
