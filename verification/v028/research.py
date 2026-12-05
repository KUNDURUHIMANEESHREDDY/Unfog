"""Research-only requirement detection; never a scope approval classifier."""
import argparse, hashlib, json, sys, time
from pathlib import Path
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.neighbors import NearestNeighbors
from sklearn.model_selection import GroupKFold
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import normalize
here=Path(__file__).resolve().parent
sys.path.insert(0,str(here.parent/('v026' if (here.parent/'v026'/'train_detector.py').exists() else 'v026')))
from train_detector import CHECKSUMS, TRAIN, load, family, metrics, summary, digest, model as lexical_model

MODEL='sentence-transformers/all-MiniLM-L6-v2'
REVISION='1110a243fdf4706b3f48f1d95db1a4f5529b4d41'
VALID={'e-store.doc','virtual ed.doc'}
TRAIN_DOCS=(TRAIN-VALID)|{'beyond.pdf','philips.doc'}
TEST_DOCS={'PURE_train.csv':{'libra.doc'},'PURE_test.csv':{'ctc-network.pdf'}}
FILES=('config.json','vocab.txt','model.safetensors','tokenizer.json','tokenizer_config.json','special_tokens_map.json')

def unique_rows(rows):
    seen={}; conflicts=set()
    for r in rows:
        k=r[3]
        if k in seen and seen[k][1]!=r[1]: conflicts.add(k)
        else: seen.setdefault(k,r)
    return [r for k,r in seen.items() if k not in conflicts]

def validate_splits(*splits):
    for i,a in enumerate(splits):
        for b in splits[i+1:]:
            if {family(r[2]) for r in a}&{family(r[2]) for r in b}: raise ValueError('Family leakage')
            if {r[3] for r in a}&{r[3] for r in b}: raise ValueError('Normalized text leakage')

def hard_weights(y,scores):
    y=np.asarray(y); scores=np.asarray(scores,dtype=float)
    if y.shape!=scores.shape or not np.all(np.isin(y,[0,1])) or not np.all(np.isfinite(scores)) or np.any((scores<0)|(scores>1)): raise ValueError('Invalid scores or labels')
    return np.where((y==0)&(scores>=.5),3.,1.)

def prune(ref,target):
    exact=[r for r in target if r[3] not in {x[3] for x in ref}]
    if not exact: return [],{'exact':len(target),'near':0}
    vec=TfidfVectorizer(analyzer='char',ngram_range=(3,5)); a=vec.fit_transform([r[0] for r in ref]); b=vec.transform([r[0] for r in exact]); d,_=NearestNeighbors(n_neighbors=1,metric='cosine',algorithm='brute').fit(a).kneighbors(b)
    return [r for r,v in zip(exact,d[:,0]) if v>.05],{'exact':len(target)-len(exact),'near':int(sum(d[:,0]<=.05))}

def head(): return LogisticRegression(C=2,max_iter=1000,random_state=42)
def threshold(y,s): return max([(metrics(y,s>=t),t) for t in (.3,.4,.5,.6,.7,.8)],key=lambda a:(a[0]['f1'] or 0,a[0]['precision'] or 0,-abs(a[1]-.5)))
def manifest(rows): return [{'document':r[2],'source_sha256':hashlib.sha256(r[3].encode()).hexdigest(),'label':r[1]} for r in rows]
def write(p,v): p.write_text(json.dumps(v,indent=2),encoding='utf-8')

def run(root,checkpoint,expected,out):
    import torch, transformers
    from transformers import AutoModel, AutoTokenizer
    torch.set_num_threads(2); torch.set_num_interop_threads(1); torch.manual_seed(42)
    for f,h in CHECKSUMS.items():
        if hashlib.md5((root/f).read_bytes()).hexdigest()!=h: raise ValueError('Corpus checksum mismatch '+f)
    weights={f:digest(checkpoint/f) for f in FILES}
    if weights!=json.loads(expected.read_text(encoding='utf-8-sig')): raise ValueError('Checkpoint checksum mismatch')
    out.mkdir(parents=True,exist_ok=False); started=time.monotonic()
    train,_=load(root/'PURE_train.csv',TRAIN_DOCS); val,_=load(root/'PURE_train.csv',VALID); test=[]
    for f,docs in TEST_DOCS.items(): test.extend(load(root/f,docs)[0])
    train=unique_rows(train); val,vd=prune(train,unique_rows(val)); test,td=prune(train+val,unique_rows(test)); validate_splits(train,val,test)
    if any(len({r[1] for r in s})!=2 for s in (train,val,test)) or len({r[2] for r in test})!=2: raise ValueError('Insufficient split coverage')
    freeze={'train':manifest(train),'validation':manifest(val),'holdout':manifest(test),'model':MODEL,'revision':REVISION,'weights':weights,'weight_rule':'OOF negative score >=0.5 -> 3x weight','threshold_grid':[.3,.4,.5,.6,.7,.8]}
    write(out/'frozen-splits.json',freeze)
    report={'scope':'Binary statement detection research only; no full-brief approval labels. Filtered published PURE data, new held-out documents. Frozen encoder, trained heads.','model':MODEL,'revision':REVISION,'weights':weights,'dataset_sha256':{f:digest(root/f) for f in CHECKSUMS},'split_sha256':digest(out/'frozen-splits.json'),'train':summary(train),'validation':summary(val),'holdout':summary(test),'validation_dedup':vd,'holdout_dedup':td,'torch':torch.__version__,'transformers':transformers.__version__,'status':'encoding','models':{}}
    write(out/'report.json',report); print('FROZEN',json.dumps({k:report[k] for k in ('train','validation','holdout','split_sha256')}),flush=True)
    tok=AutoTokenizer.from_pretrained(checkpoint,local_files_only=True,trust_remote_code=False); encoder=AutoModel.from_pretrained(checkpoint,local_files_only=True,use_safetensors=True,trust_remote_code=False); encoder.eval(); encoder.requires_grad_(False)
    def embed(rows):
        result=[]; start=time.perf_counter()
        with torch.inference_mode():
            for i in range(0,len(rows),32):
                v=tok([r[0] for r in rows[i:i+32]],padding=True,truncation=True,max_length=96,return_tensors='pt'); z=encoder(**v).last_hidden_state; mask=v['attention_mask'].unsqueeze(-1); result.append(((z*mask).sum(1)/mask.sum(1).clamp(min=1)).cpu().numpy())
        return normalize(np.concatenate(result)),(time.perf_counter()-start)*1000/len(rows)
    x,train_ms=embed(train); xv,val_ms=embed(val); y=np.array([r[1] for r in train]); yv=np.array([r[1] for r in val]); groups=np.array([family(r[2]) for r in train]); oof=np.full(len(y),np.nan)
    for a,b in GroupKFold(n_splits=4).split(x,y,groups):
        if set(groups[a])&set(groups[b]): raise ValueError('Crossfit leakage')
        oof[b]=head().fit(x[a],y[a]).predict_proba(x[b])[:,1]
    w=hard_weights(y,oof); report.update(parameters=sum(p.numel() for p in encoder.parameters()),train_embedding_ms=train_ms,validation_embedding_ms=val_ms,hard_negatives=int(sum(w>1)),status='trained')
    fitted={}
    for name,ww in [('standard',np.ones(len(y))),('hard_negative',w)]:
        m=head().fit(x,y,sample_weight=ww); v,t=threshold(yv,m.predict_proba(xv)[:,1]); fitted[name]=(m,t)
        file=out/(name+'.npz'); np.savez(file,coef=m.coef_,intercept=m.intercept_,threshold=t); report['models'][name]={'validation':v,'threshold':t,'artifact_sha256':digest(file)}
    # Same split lexical control, no model selection using test data.
    lm=lexical_model('lexical').fit([r[0] for r in train],y); lv,lt=threshold(yv,lm.predict_proba([r[0] for r in val])[:,1]); report['models']['lexical_control']={'validation':lv,'threshold':lt}
    report['selected_on_validation']=max(report['models'],key=lambda k:report['models'][k]['validation']['f1'] or 0); write(out/'pretest.json',report); report['pretest_sha256']=digest(out/'pretest.json'); print('PRETEST',json.dumps(report['models']),flush=True)
    xt,ms=embed(test); yt=np.array([r[1] for r in test]); report['holdout_embedding_ms']=ms
    preds={k:m.predict_proba(xt)[:,1]>=t for k,(m,t) in fitted.items()}; preds['lexical_control']=lm.predict_proba([r[0] for r in test])[:,1]>=lt
    for k,p in preds.items(): report['models'][k].update(holdout=metrics(yt,p),per_document={d:metrics(yt[[r[2]==d for r in test]],p[[r[2]==d for r in test]]) for d in sorted({r[2] for r in test})})
    report.update(status='measured',elapsed_seconds=time.monotonic()-started); write(out/'report.json',report); print('FINAL',json.dumps(report),flush=True)

if __name__=='__main__':
    p=argparse.ArgumentParser(); [p.add_argument(x,type=Path) for x in ('data','checkpoint','expected_hashes','output')]; a=p.parse_args(); run(a.data,a.checkpoint,a.expected_hashes,a.output)
