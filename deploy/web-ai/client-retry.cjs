'use strict';
// The public proxy may close a connection during frontend startup.
// Retry only proxy failures and network TypeErrors, with one overall deadline.
async function cloudAnalyze(source,{fetchImpl=fetch,now=Date.now,delay=ms=>new Promise(r=>setTimeout(r,ms)),onRetry=()=>{}}={}){
 const deadline=now()+190000;
 for(let attempt=0;attempt<4;attempt++){
  let response;
  try{
   response=await fetchImpl('/api/analyze',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({source}),signal:AbortSignal.timeout(Math.max(1,deadline-now()))});
  }catch(error){
   if(error?.name!=='TypeError'||attempt===3||now()+5000>=deadline)throw error;
  }
  if(response&&!([502,504].includes(response.status)))return response;
  if(attempt===3||now()+5000>=deadline){if(response)return response;throw new Error('Cloud connection unavailable');}
  if(response)await response.body?.cancel().catch(()=>{});
  onRetry(attempt+1);
  await delay(2000*(attempt+1));
 }
 throw new Error('Cloud connection unavailable');
}
module.exports={cloudAnalyze};