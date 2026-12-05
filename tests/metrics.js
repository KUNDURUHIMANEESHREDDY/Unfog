'use strict';
// A conservative phrase+field proxy, not a substitute for human entailment review.
function score(f, rows) {
  const confirmed = rows.filter(r=>r.status==='confirmed');
  const forbidden = confirmed.filter(r=>f.forbidden.some(p=>r.evidence.toLowerCase().includes(p.toLowerCase())));
  const eligible = confirmed.filter(r=>!forbidden.includes(r));
  const matches = new Map();
  function assign(g, seen) {
    const [field, phrase] = f.expected[g];
    for (let i=0;i<eligible.length;i++) {
      if (seen.has(i)||eligible[i].field!==field||!eligible[i].evidence.toLowerCase().includes(phrase.toLowerCase())) continue;
      seen.add(i);
      if (!matches.has(i)||assign(matches.get(i),seen)) { matches.set(i,g);return true; }
    }
    return false;
  }
  f.expected.forEach((_,g)=>assign(g,new Set()));
  const matched = new Set(matches.values());
  const fp=confirmed.length-matches.size, fn=f.expected.length-matches.size;
  return {hits:matches.size,expected:f.expected.length,confirmed:confirmed.length,fp,fn,
    forbidden:forbidden.map(r=>({field:r.field,evidence:r.evidence})),
    unmatched:eligible.filter((_,i)=>!matches.has(i)).map(r=>({field:r.field,evidence:r.evidence})),
    missed:f.expected.filter((_,i)=>!matched.has(i))};
}
function summarize(rows, fixtures) {
  const ok=rows.filter(r=>!r.error), tp=ok.reduce((a,r)=>a+r.hits,0), predicted=ok.reduce((a,r)=>a+r.confirmed,0), expected=fixtures.reduce((a,r)=>a+r.expected.length,0);
  const precision=predicted?tp/predicted:null, recall=expected?tp/expected:null;
  return {completed:ok.length,total:fixtures.length,tp,expected,predicted,fp:predicted-tp,fn:expected-tp,precision,recall,f1:precision===null||recall===null?null:(precision+recall?2*precision*recall/(precision+recall):0),forbidden:ok.reduce((a,r)=>a+r.forbidden.length,0),errors:rows.length-ok.length};
}
module.exports={score,summarize};
