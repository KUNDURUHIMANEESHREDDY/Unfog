"""Train binary requirement detectors; never infer approved scope from these scores."""
import csv, hashlib, json, re, sys, time, unicodedata
from pathlib import Path
import numpy as np
import sklearn, joblib
from sklearn.base import clone
from sklearn.decomposition import TruncatedSVD
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import precision_recall_fscore_support, confusion_matrix
from sklearn.model_selection import GroupKFold
from sklearn.pipeline import Pipeline, FeatureUnion
from sklearn.preprocessing import Normalizer
from sklearn.neighbors import NearestNeighbors

CHECKSUMS={'PURE_train.csv':'b4e8203cc83adfe48ae4e39aded00840','PURE_valid.csv':'6cf58cf8ecdc7978a441701bef8b3baa','PURE_test.csv':'c3c049205dda22cfcab37f442883b6c8'}
TRAIN={'inventory.pdf','inventory-2.0.pdf','inventory 2.0.pdf','library.pdf','2009 - library.doc','peazip.pdf','gparted.pdf','split merge.pdf','e-store.doc','virtual ed.doc'}
TEST={'home 1.3.pdf','nlm.doc'}
# Restrict this pilot to ordinary software documents and exclude sensitive subject matter.
EXCLUDE=re.compile(r'\b(?:weapon|gun|ammo|military|missile|explosive|drone|drug|gambl|betting|attack|surveillance|password|credential|bank|medical|patient|surgery|violence|kill|combat|defen[cs]e|munition|radar|targeting|firearm|narcotic|alcohol|tobacco|pornograph|sex|suicid|self.harm|hack|malware|exploit|poison|toxic)\w*\b',re.I)
def norm(s): return ' '.join(unicodedata.normalize('NFKC',s).casefold().split())
def digest(p): return hashlib.sha256(p.read_bytes()).hexdigest()
def family(doc):
    if 'inventory' in doc:return 'inventory-family'
    if 'library' in doc:return 'library-family'
    return doc
def load(p,allow):
    rows=[]; seen={}; conflict=set()
    with p.open(encoding='utf-8-sig',newline='') as f:
        for r in csv.DictReader(f):
            doc=r['Name of Doc'].strip().lower(); text=r['Requirement']; label=r['Req/Not Req'].strip()
            if doc not in allow or label not in {'Req','Not_Req'} or not 12<=len(text)<=500 or EXCLUDE.search(text):continue
            k=norm(text); y=int(label=='Req')
            if k in seen:
                if seen[k][1]!=y:conflict.add(k)
                continue
            seen[k]=(text,y,doc,k)
    return [r for k,r in seen.items() if k not in conflict],len(conflict)
def model(kind):
    word=TfidfVectorizer(ngram_range=(1,2),min_df=2,sublinear_tf=True,max_features=18000)
    char=TfidfVectorizer(analyzer='char',ngram_range=(3,5),min_df=3,sublinear_tf=True,max_features=24000)
    lexical=FeatureUnion([('word',word),('char',char)])
    semantic=Pipeline([('word',TfidfVectorizer(ngram_range=(1,2),min_df=2,sublinear_tf=True,max_features=18000)),('svd',TruncatedSVD(n_components=48,random_state=42,n_iter=7)),('norm',Normalizer())])
    features={'lexical':lexical,'latent_semantic':semantic,'hybrid':FeatureUnion([('lexical',lexical),('latent',semantic)])}[kind]
    return Pipeline([('features',features),('classifier',LogisticRegression(max_iter=1000,C=2,random_state=42))])
def metrics(y,p):
    tn,fp,fn,tp=map(int,confusion_matrix(y,p,labels=[0,1]).ravel()); prec=tp/(tp+fp) if tp+fp else None; rec=tp/(tp+fn) if tp+fn else None
    return dict(n=len(y),tp=tp,fp=fp,tn=tn,fn=fn,precision=prec,recall=rec,f1=2*tp/(2*tp+fp+fn) if 2*tp+fp+fn else None)
def summary(rows):return {'rows':len(rows),'positive':sum(r[1] for r in rows),'documents':{d:sum(r[2]==d for r in rows) for d in sorted({r[2] for r in rows})},'groups':sorted({family(r[2]) for r in rows})}
def run(root,out):
    out.mkdir(parents=True,exist_ok=False); started=time.monotonic()
    for f,h in CHECKSUMS.items():
        if hashlib.md5((root/f).read_bytes()).hexdigest()!=h:raise ValueError('Dataset checksum mismatch: '+f)
    train,conf_train=load(root/'PURE_train.csv',TRAIN); x=[r[0] for r in train]; y=np.array([r[1] for r in train]); groups=np.array([family(r[2]) for r in train]); folds=list(GroupKFold(n_splits=4).split(x,y,groups)); report={'scope':'Filtered published PURE labels; binary statement detection only, not approval or atomic extraction. Previously sampled test documents were used in older prompt experiments, not in training this model.','dataset_sha256':{f:digest(root/f) for f in CHECKSUMS},'sklearn':sklearn.__version__,'train':summary(train),'train_conflicting_duplicates_removed':conf_train,'validation':'4-fold training-document-family cross-validation; published single-document validation split verified but unused','folds':[],'models':{}}
    for a,b in folds:
        assert not set(groups[a])&set(groups[b]); report['folds'].append({'train_groups':sorted(set(groups[a])),'validation_groups':sorted(set(groups[b])),'validation_rows':len(b)})
    fitted={}
    for kind in ('lexical','latent_semantic','hybrid'):
        oof=np.zeros(len(x))
        for a,b in folds:
            m=model(kind);m.fit([x[i] for i in a],y[a]);oof[b]=m.predict_proba([x[i] for i in b])[:,1]
        choices=[(metrics(y,oof>=t),float(t)) for t in (.25,.35,.45,.5,.55,.65,.75)]
        cv,t=max(choices,key=lambda q:(q[0]['f1'] or 0,q[0]['precision'] or 0,-abs(q[1]-.5)))
        m=model(kind).fit(x,y);fitted[kind]=(m,t);report['models'][kind]={'threshold':t,'group_cv':cv,'threshold_grid':[{'threshold':v,**r} for r,v in choices]};print(kind,'CV',json.dumps(cv),flush=True)
    selected=max(fitted,key=lambda k:report['models'][k]['group_cv']['f1']);report['selected_on_cv']=selected
    # Freeze all models and the selected threshold before loading held-out text.
    for kind,(m,t) in fitted.items():
        p=out/(kind+'.joblib');joblib.dump({'model':m,'threshold':t,'scope':'binary detection only'},p,compress=3);report['models'][kind]['artifact_sha256']=digest(p);report['models'][kind]['artifact_bytes']=p.stat().st_size
    (out/'pretest.json').write_text(json.dumps(report,indent=2),encoding='utf-8'); report['pretest_sha256']=digest(out/'pretest.json')
    test,conf_test=load(root/'PURE_test.csv',TEST); assert not {family(r[2]) for r in train}&{family(r[2]) for r in test}
    trainkeys={r[3] for r in train}; before=len(test);test=[r for r in test if r[3] not in trainkeys];report['exact_cross_split_removed']=before-len(test)
    # Training-only char vocabulary; remove high-similarity test rows without consulting labels.
    near=TfidfVectorizer(analyzer='char',ngram_range=(3,5),min_df=1); tr=near.fit_transform(x); te=near.transform([r[0] for r in test]); distances,_=NearestNeighbors(n_neighbors=1,metric='cosine',algorithm='brute').fit(tr).kneighbors(te); keep=distances[:,0]>.05; clean=[r for r,k in zip(test,keep) if k];report['near_duplicate_threshold_cosine']=.95;report['near_duplicates_removed']=len(test)-len(clean);report['test_before_near_filter']=summary(test);report['test']=summary(clean);report['test_conflicting_duplicates_removed']=conf_test
    for kind,(m,t) in fitted.items():
        texts=[r[0] for r in clean]; ts=time.perf_counter();scores=m.predict_proba(texts)[:,1]; elapsed=(time.perf_counter()-ts)*1000; yt=np.array([r[1] for r in clean]);pred=scores>=t; r=report['models'][kind];r['holdout']=metrics(yt,pred);r['holdout_before_near_filter']=metrics([v[1] for v in test],m.predict_proba([v[0] for v in test])[:,1]>=t);r['per_document']={d:metrics(yt[[v[2]==d for v in clean]],pred[[v[2]==d for v in clean]]) for d in sorted({v[2] for v in clean})};r['batch_ms']=elapsed;r['mean_ms_per_statement']=elapsed/len(clean);print(kind,'TEST',json.dumps(r['holdout']),flush=True)
    report['elapsed_seconds']=time.monotonic()-started;report['status']='measured';(out/'report.json').write_text(json.dumps(report,indent=2),encoding='utf-8');print('FINAL',json.dumps({'selected':selected,'train':report['train'],'test':report['test'],'models':{k:{'cv':v['group_cv'],'test':v['holdout'],'threshold':v['threshold']} for k,v in report['models'].items()},'exact_removed':report['exact_cross_split_removed'],'near_removed':report['near_duplicates_removed']}),flush=True)
if __name__=='__main__':
    if len(sys.argv)!=3:raise SystemExit('Usage: train_detector.py DATA_DIR NEW_OUTPUT_DIR')
    run(Path(sys.argv[1]),Path(sys.argv[2]))
