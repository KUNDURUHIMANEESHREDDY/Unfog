'use strict';
const fs=require('fs'),path=require('path'),crypto=require('crypto'),{createSemanticAdapter}=require('./qwen-semantic.cjs');
const root=path.join(__dirname,'..'),old=require('../FNFC-selected100.json'),oldReport=require('../FNFC-v018-results.json');
const sha=s=>crypto.createHash('sha256').update(s).digest('hex');
const a=createSemanticAdapter();
const dest=path.join(__dirname,'missed11-results.json');
(async()=>{const rows=[];for(const c of oldReport.cases.filter(c=>!c.confirmed)){try{const src=old[c.index-1].text,r=await a.extract(src);const row={index:c.index,confirmed:r.records.filter(x=>x.status==='confirmed').length,exact:r.records.every(x=>src.slice(...x.span)===x.evidence),semantic:r.semantic,elapsedMs:r.elapsedMs};rows.push(row);console.log(JSON.stringify(row));}catch(e){rows.push({index:c.index,error:e.message});}fs.writeFileSync(dest,JSON.stringify(rows,null,2));}console.log('FINAL '+JSON.stringify({completed:rows.filter(x=>!x.error).length,recovered:rows.filter(x=>x.confirmed>0).length,semanticRecovered:rows.filter(x=>x.semantic?.admitted>0).length}));})().catch(e=>{console.error(e);process.exitCode=1});
