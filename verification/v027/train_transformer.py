"""Offline BERT Tiny fine-tuning for binary requirement detection, not scope approval."""
import argparse, hashlib, json, random, sys, time
from pathlib import Path
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.neighbors import NearestNeighbors
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / 'v026'))
from train_detector import CHECKSUMS, TRAIN, load, family, metrics, summary, digest

MODEL_ID='google/bert_uncased_L-2_H-128_A-2'
REVISION='12e6feda7b005864b03bd5f7f5b6a7d00f24c82e'
WEIGHTS={'config.json':'508e1f01aae55d73355cbdd82609be2f43ba5a0d3428837adbe56cf8391f8b39','vocab.txt':'07eced375cec144d27c900241f3e339478dec958f92fddbc551f295c992038a3','model.safetensors':'7fb69ad9f6866d8983183c930e33828f326470bf6ad8bbb2ad4ed957a92e9414'}
VALID={'e-store.doc','virtual ed.doc'}
TRAIN_DOCS=TRAIN-VALID
TEST_DOCS={'PURE_train.csv':{'clarus high.doc'},'PURE_valid.csv':{'hats.pdf'}}
SEED=42

def prune(reference, target):
    keys={r[3] for r in reference}; exact=[r for r in target if r[3] not in keys]
    vec=TfidfVectorizer(analyzer='char',ngram_range=(3,5)); a=vec.fit_transform([r[0] for r in reference]); b=vec.transform([r[0] for r in exact]); d,_=NearestNeighbors(n_neighbors=1,metric='cosine',algorithm='brute').fit(a).kneighbors(b)
    return [r for r,s in zip(exact,d[:,0]) if s>.05],{'exact_removed':len(target)-len(exact),'near_removed':int(sum(d[:,0]<=.05)),'cosine_threshold':.95}

def verify(root,model_dir):
    for f,h in CHECKSUMS.items():
        if hashlib.md5((root/f).read_bytes()).hexdigest()!=h:raise ValueError('Corpus checksum mismatch: '+f)
    for f,h in WEIGHTS.items():
        if digest(model_dir/f)!=h:raise ValueError('Pretrained checkpoint mismatch: '+f)

def choose_threshold(y,scores):
    choices=[(metrics(y,scores>=t),t) for t in (.3,.4,.5,.6,.7,.8)]
    return max(choices,key=lambda a:(a[0]['f1'] or 0,a[0]['precision'] or 0,-abs(a[1]-.5)))

def main(root,model_dir,out):
    import torch, transformers
    from transformers import BertTokenizerFast, BertForSequenceClassification
    torch.set_num_threads(2); torch.set_num_interop_threads(1); torch.manual_seed(SEED); np.random.seed(SEED); random.seed(SEED)
    verify(root,model_dir); out.mkdir(parents=True,exist_ok=False); start=time.monotonic()
    train,tc=load(root/'PURE_train.csv',TRAIN_DOCS); val,vc=load(root/'PURE_train.csv',VALID); val,vd=prune(train,val)
    assert not {family(r[2]) for r in train}&{family(r[2]) for r in val}
    assert all(len({r[1] for r in s})==2 for s in (train,val))
    tok=BertTokenizerFast.from_pretrained(str(model_dir),local_files_only=True)
    model,info=BertForSequenceClassification.from_pretrained(str(model_dir),num_labels=2,use_safetensors=True,local_files_only=True,output_loading_info=True)
    # The classifier head is initialized; all pretrained encoder weights must load.
    if any(k.startswith('bert.') for k in info['missing_keys']) or info['mismatched_keys'] or info['error_msgs']:raise RuntimeError('Encoder not fully loaded')
    maxlen=96; batch=16; epochs=3
    def encode(rows):
        return tok([r[0] for r in rows],truncation=True,padding='max_length',max_length=maxlen,return_tensors='pt')
    def predict(rows):
        enc=encode(rows); model.eval(); probs=[]; ts=time.perf_counter()
        with torch.inference_mode():
            for i in range(0,len(rows),batch):probs.extend(torch.softmax(model(**{k:v[i:i+batch] for k,v in enc.items()}).logits,dim=-1)[:,1].cpu().tolist())
        return np.asarray(probs),(time.perf_counter()-ts)*1000
    xt=encode(train); yt=torch.tensor([r[1] for r in train]); yv=np.array([r[1] for r in val]); optimizer=torch.optim.AdamW(model.parameters(),lr=3e-4,weight_decay=.01)
    nsteps=epochs*((len(train)+batch-1)//batch); scheduler=transformers.get_linear_schedule_with_warmup(optimizer,max(1,nsteps//10),nsteps)
    report={'scope':'Binary requirement detection only; new document families reserved before training. Filtered corpus; not approval status or full-brief extraction.','model_id':MODEL_ID,'revision':REVISION,'pretrained_sha256':WEIGHTS,'dataset_sha256':{f:digest(root/f) for f in CHECKSUMS},'torch':torch.__version__,'transformers':transformers.__version__,'train':summary(train),'validation':summary(val),'validation_dedup':vd,'train_conflicts':tc,'validation_conflicts':vc,'parameters':sum(p.numel() for p in model.parameters()),'trainable_parameters':sum(p.numel() for p in model.parameters() if p.requires_grad),'seed':SEED,'max_length':maxlen,'batch_size':batch,'epochs':[],'learning_rate':3e-4,'test_documents_reserved':{k:sorted(v) for k,v in TEST_DOCS.items()},'status':'training'}
    def save(): (out/'report.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
    save(); print('TRAIN',json.dumps({'train':report['train'],'validation':report['validation'],'params':report['parameters']}),flush=True)
    best=None
    for epoch in range(1,epochs+1):
        model.train(); loss_sum=0; count=0; perm=torch.randperm(len(train))
        for indices in perm.split(batch):
            optimizer.zero_grad(set_to_none=True); result=model(**{k:v[indices] for k,v in xt.items()},labels=yt[indices]); result.loss.backward(); torch.nn.utils.clip_grad_norm_(model.parameters(),1.0); optimizer.step(); scheduler.step(); loss_sum+=result.loss.item()*len(indices); count+=len(indices)
        scores,_=predict(val); m,t=choose_threshold(yv,scores); record={'epoch':epoch,'train_loss':loss_sum/count,'validation':m,'threshold':t}; report['epochs'].append(record)
        if best is None or (m['f1'] or 0)>(best['validation']['f1'] or 0):
            best=record; model.save_pretrained(out/'selected',safe_serialization=True); tok.save_pretrained(out/'selected')
        save(); print('EPOCH',json.dumps(record),flush=True)
    report['selected']=best; report['artifact_sha256']=digest(out/'selected'/'model.safetensors'); report['artifact_bytes']=(out/'selected'/'model.safetensors').stat().st_size
    (out/'pretest.json').write_text(json.dumps(report,indent=2),encoding='utf-8'); report['pretest_sha256']=digest(out/'pretest.json'); model=BertForSequenceClassification.from_pretrained(out/'selected',use_safetensors=True,local_files_only=True)
    test=[]; conflicts=0
    for f,docs in TEST_DOCS.items():
        rows,c=load(root/f,docs); test.extend(rows); conflicts+=c
    assert not {family(r[2]) for r in train+val}&{family(r[2]) for r in test}
    test,td=prune(train+val,test); assert len({r[2] for r in test})==2 and len({r[1] for r in test})==2
    y=np.array([r[1] for r in test]); scores,ms=predict(test); pred=scores>=best['threshold']; report.update(test=summary(test),test_dedup=td,test_conflicts=conflicts,holdout=metrics(y,pred),per_document={d:metrics(y[[r[2]==d for r in test]],pred[[r[2]==d for r in test]]) for d in sorted({r[2] for r in test})},warm_forward_mean_ms=ms/len(test),elapsed_seconds=time.monotonic()-start,status='measured')
    save(); print('FINAL',json.dumps(report),flush=True)

if __name__=='__main__':
    p=argparse.ArgumentParser(); p.add_argument('data_dir',type=Path); p.add_argument('checkpoint',type=Path); p.add_argument('new_output_dir',type=Path); args=p.parse_args(); main(args.data_dir,args.checkpoint,args.new_output_dir)
