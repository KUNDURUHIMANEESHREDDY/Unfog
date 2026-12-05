"""Prepare human-adjudicated approval-status examples; never invent labels."""
import argparse, hashlib, json, unicodedata
from pathlib import Path

def normalized(s):
    return ' '.join(unicodedata.normalize('NFKC',s).casefold().split())

def slice_utf16(source, span):
    raw=source.encode('utf-16-le')
    if not isinstance(span,list) or len(span)!=2 or any(type(i) is not int for i in span):raise ValueError('Invalid UTF-16 span')
    a,b=span
    if not 0<=a<b<=len(raw)//2:raise ValueError('Span outside source')
    return raw[2*a:2*b].decode('utf-16-le')

def prepare(gold, manifest, *, min_acceptance=100):
    """Require a separate source-family partition and exact adjudicated evidence.

    Metadata attestations do not independently prove human provenance. The output
    remains private, and is not a release certificate or an approval predictor.
    """
    splits={'train':[], 'validation':[], 'acceptance':[]}; families={}; seen_sources=set(); seen_ids=set()
    cases=gold.get('cases'); entries=manifest.get('cases')
    if not isinstance(cases,list) or not isinstance(entries,list):raise ValueError('Cases required')
    mapping={m['id']:m for m in entries}
    if len(mapping)!=len(entries) or len(mapping)!=len(cases):raise ValueError('Manifest mismatch')
    counts={s:0 for s in splits}
    for case in cases:
        cid=case.get('id'); source=case.get('source'); m=mapping.get(cid,{})
        if not isinstance(cid,str) or not cid.strip() or cid in seen_ids or not isinstance(source,str) or not source.strip():raise ValueError('Invalid case')
        seen_ids.add(cid); key=normalized(source)
        if key in seen_sources:raise ValueError('Duplicate source')
        seen_sources.add(key)
        if m.get('sourceHash')!=hashlib.sha256(source.encode()).hexdigest():raise ValueError('Source hash mismatch')
        reviewers=case.get('reviewers'); adjudicator=case.get('adjudicator')
        if not isinstance(reviewers,list) or len(reviewers)!=2 or not all(isinstance(x,str) and x.strip() for x in reviewers+[adjudicator]) or len(set(reviewers+[adjudicator]))!=3 or not case.get('adjudication') or not case.get('provenance'):raise ValueError('Independent adjudication metadata missing')
        if m.get('permissionCleared') is not True or m.get('independentlyAuthored') is not True or m.get('humanReviewed') is not True:raise ValueError('Human review and permission attestations required')
        split=m.get('split'); family=m.get('family')
        if split not in splits or not isinstance(family,str) or not normalized(family):raise ValueError('Source family and split required')
        family=normalized(family)
        if family in families and families[family]!=split:raise ValueError('Family leakage')
        families[family]=split; counts[split]+=1
        spans={}
        for label,rows in [('record',case.get('records')),('forbidden',case.get('forbidden'))]:
            if not isinstance(rows,list):raise ValueError('Incomplete annotations')
            for r in rows:
                span=r.get('span'); evidence=r.get('evidence')
                if not isinstance(evidence,str) or slice_utf16(source,span)!=evidence:raise ValueError('Evidence mismatch')
                status=r.get('status') if label=='record' else 'forbidden'
                if status not in ('confirmed','unclear','forbidden') or (label=='record' and status=='forbidden') or (label=='forbidden' and not r.get('reason')):raise ValueError('Invalid decision annotation')
                k=tuple(span); prev=spans.get(k)
                if prev is not None and prev!=status:
                    if {prev,status}=={'unclear','forbidden'}:spans[k]='forbidden'
                    else:raise ValueError('Contradictory approval annotation')
                else:spans[k]=status
        for a,sta in spans.items():
            for b,stb in spans.items():
                if sta=='confirmed' and stb=='forbidden' and a[0]<b[1] and b[0]<a[1]:raise ValueError('Confirmed evidence overlaps forbidden evidence')
        for span,status in spans.items():
            splits[split].append({'id':cid,'family':family,'source':source,'span':list(span),'evidence':slice_utf16(source,list(span)),'status':status})
    if counts['acceptance']<min_acceptance or not counts['train'] or not counts['validation']:raise ValueError('Need separate training, validation and at least 100 acceptance briefs')
    for s in splits:
        if {r['status'] for r in splits[s]}!={'confirmed','unclear','forbidden'}:raise ValueError('Missing approval class in '+s)
    return {'scope':'Human-labeled training preparation only; provenance and semantic correctness require external verification','brief_counts':counts,'splits':splits,'requiresExternalHumanVerification':True}

if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('gold',type=Path);p.add_argument('gold_sha256');p.add_argument('manifest',type=Path);p.add_argument('manifest_sha256');p.add_argument('new_output',type=Path);a=p.parse_args()
    raw=a.gold.read_bytes(); m=a.manifest.read_bytes()
    if hashlib.sha256(raw).hexdigest()!=a.gold_sha256 or hashlib.sha256(m).hexdigest()!=a.manifest_sha256:raise SystemExit('Frozen input hash mismatch')
    data=prepare(json.loads(raw),json.loads(m));data.update(gold_sha256=a.gold_sha256,manifest_sha256=a.manifest_sha256)
    with a.new_output.open('x',encoding='utf-8') as f:json.dump(data,f,ensure_ascii=False,indent=2)
    print(json.dumps(data['brief_counts']))
