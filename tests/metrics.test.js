const test=require('node:test');const assert=require('node:assert/strict');const {score,summarize}=require('./metrics');
const r=(evidence,field='Features')=>({status:'confirmed',evidence,field});
test('one confirmed output cannot claim two gold requirements',()=>{const f={expected:[['Features','foo'],['Features','bar']],forbidden:[]};assert.equal(score(f,[r('foo and bar')]).hits,1);});
test('forbidden promotions never receive credit',()=>{const f={expected:[['Features','foo']],forbidden:['optional']};const s=score(f,[r('foo optional')]);assert.equal(s.hits,0);assert.equal(s.fp,1);assert.equal(s.forbidden.length,1);});
test('duplicate predictions count as false positives',()=>{const f={expected:[['Features','foo']],forbidden:[]};const s=score(f,[r('foo'),r('foo')]);assert.equal(s.hits,1);assert.equal(s.fp,1);});
test('maximum matching avoids greedy undercount',()=>{const f={expected:[['Features','foo'],['Features','bar']],forbidden:[]};assert.equal(score(f,[r('foo and bar'),r('foo')]).hits,2);});
test('failed cases remain in recall denominator',()=>{const f={expected:[['Features','foo']],forbidden:[]};const s=summarize([score(f,[r('foo')]),{error:'timeout'}],[f,f]);assert.equal(s.recall,.5);assert.equal(s.precision,1);assert.equal(s.completed,1);});
