'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {prepare,adjudicatorPacket}=require('../verification/v020/review-intake.cjs');
const manifest={cases:[{id:'test',source:'Export reports.',provenance:'Synthetic test only',permissionCleared:true,independentlyAuthored:true}]};
function reviewed(id){const p=prepare(manifest,{min:1});p.reviewer=id;p.cases[0].completed=true;return p;}
test('owner-assisted development exports cannot enter independent adjudication',()=>{
 const a=reviewed('owner-development'),b=reviewed('test-b');a.reviewMode='owner-assisted-development';
 assert.throws(()=>adjudicatorPacket(manifest,a,b,{min:1}),/owner|development/i);
 delete a.reviewMode;assert.throws(()=>adjudicatorPacket(manifest,a,b,{min:1}),/owner|development/i);
});
