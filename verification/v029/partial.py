"""Offline research: frozen vs last-layer MiniLM; binary labels only."""
import argparse, hashlib, json, sys, time
from pathlib import Path
import numpy as np
sys.path[:0]=[str(Path(__file__).resolve().parent.parent/'v028'),str(Path(__file__).resolve().parent.parent/'v026')]
from research import TRAIN_DOCS as PREVIOUS, VALID, FILES, MODEL, REVISION, unique_rows, prune, validate_splits, manifest, threshold, write
from train_detector import CHECKSUMS, load, family, summary, metrics, digest
TRAIN_DOCS=PREVIOUS|{'mashboot.pdf'}
TEST_DOCS={'PURE_test.csv':{'warc iii.pdf','fishing.pdf'}}
RETIRED={'home 1.3.pdf','nlm.doc','clarus high.doc','hats.pdf','ctc-network.pdf','libra.doc'}
def configure(model,n):
    layers=getattr(getattr(model,'encoder',None),'layer',None)
    if layers is None or type(n) is not int or not 0<=n<=len(layers): raise ValueError('Invalid encoder layout or layer count')
    for p in model.parameters(): p.requires_grad_(False)
    if n:
        for layer in layers[-n:]:
            for p in layer.parameters(): p.requires_grad_(True)

def run(root,checkpoint,hashfile,out):
    import torch
    from transformers import AutoModel, AutoTokenizer
    torch.set_num_threads(2); torch.set_num_interop_threads(1)
    for f,h in CHECKSUMS.items():
        if hashlib.md5((root/f).read_bytes()).hexdigest()!=h: raise ValueError('Corpus mismatch')
    weights={f:digest(checkpoint/f) for f in FILES}
    if weights!=json.loads(hashfile.read_text(encoding='utf-8-sig')): raise ValueError('Checkpoint mismatch')
    assert not (TRAIN_DOCS|VALID|set().union(*TEST_DOCS.values()))&RETIRED
    train,_=load(root/'PURE_train.csv',TRAIN_DOCS); train=unique_rows(train); val,_=load(root/'PURE_train.csv',VALID); val,vd=prune(train,unique_rows(val)); test=[]
    for f,docs in TEST_DOCS.items(): test.extend(load(root/f,docs)[0])
    test,td=prune(train+val,unique_rows(test)); validate_splits(train,val,test)
    assert len({r[2] for r in test})==2 and all(len({r[1] for r in s})==2 for s in (train,val,test))
    out.mkdir(parents=True,exist_ok=False); start=time.monotonic()
    write(out/'split.json',{'train':manifest(train),'validation':manifest(val),'holdout':manifest(test),'weights':weights,'epochs':2,'seed':42,'layers':[0,1]})
    report={'scope':'Binary detection research; no approval labels. Same-split frozen versus last-layer trainable MiniLM, both with a trained linear head.','model':MODEL,'revision':REVISION,'weights':weights,'split_sha256':digest(out/'split.json'),'train':summary(train),'validation':summary(val),'holdout':summary(test),'validation_dedup':vd,'test_dedup':td,'models':{},'status':'training'}
    write(out/'report.json',report); print('FROZEN',json.dumps({k:report[k] for k in ('train','validation','holdout','split_sha256')}),flush=True)
    tok=AutoTokenizer.from_pretrained(checkpoint,local_files_only=True,trust_remote_code=False)
    def encode(rows): return tok([r[0] for r in rows],padding=True,truncation=True,max_length=96,return_tensors='pt')
    xt=encode(train); xv=encode(val); yt=torch.tensor([r[1] for r in train]); yv=np.array([r[1] for r in val]); batch=16
    def logits(enc,indices,encoder,head):
        z={k:v[indices] for k,v in enc.items()}; h=encoder(**z).last_hidden_state; mask=z['attention_mask'].unsqueeze(-1); emb=torch.nn.functional.normalize((h*mask).sum(1)/mask.sum(1).clamp(min=1)); return head(emb)
    def predict(enc,encoder,head):
        encoder.eval(); head.eval(); result=[]
        with torch.inference_mode():
            for idx in torch.arange(len(enc['input_ids'])).split(batch): result.extend(torch.softmax(logits(enc,idx,encoder,head),-1)[:,1].tolist())
        return np.array(result)
    for name,n in [('frozen',0),('partial',1)]:
        torch.manual_seed(42); encoder=AutoModel.from_pretrained(checkpoint,local_files_only=True,use_safetensors=True,trust_remote_code=False); configure(encoder,n); head=torch.nn.Linear(encoder.config.hidden_size,2)
        opt=torch.optim.AdamW([{'params':head.parameters(),'lr':.005},{'params':[p for p in encoder.parameters() if p.requires_grad],'lr':2e-5}],weight_decay=.01)
        r={'trainable_encoder_parameters':sum(p.numel() for p in encoder.parameters() if p.requires_grad),'epochs':[]}; best=None
        for epoch in (1,2):
            encoder.eval(); head.train(); loss=0
            # Frozen lower layers remain deterministic. Gradients still flow through trainable last layer in eval mode.
            for idx in torch.randperm(len(train)).split(batch):
                opt.zero_grad(set_to_none=True); l=torch.nn.functional.cross_entropy(logits(xt,idx,encoder,head),yt[idx]); l.backward(); opt.step(); loss+=l.item()*len(idx)
            m,t=threshold(yv,predict(xv,encoder,head)); rec={'epoch':epoch,'loss':loss/len(train),'validation':m,'threshold':t}; r['epochs'].append(rec)
            if best is None or m['f1']>best['validation']['f1']:
                best=rec; encoder.save_pretrained(out/name,safe_serialization=True); np.savez(out/(name+'.npz'),weight=head.weight.detach().numpy(),bias=head.bias.detach().numpy())
            print(name,json.dumps(rec),flush=True)
        r.update(selected=best,encoder_hash=digest(out/name/'model.safetensors'),head_hash=digest(out/(name+'.npz'))); report['models'][name]=r; write(out/'report.json',report)
    report['selected_on_validation']=max(report['models'],key=lambda k:report['models'][k]['selected']['validation']['f1']); write(out/'pretest.json',report); report['pretest_sha256']=digest(out/'pretest.json')
    xe=encode(test); y=np.array([r[1] for r in test]);
    for name,r in report['models'].items():
        encoder=AutoModel.from_pretrained(out/name,local_files_only=True,use_safetensors=True,trust_remote_code=False); head=torch.nn.Linear(encoder.config.hidden_size,2); w=np.load(out/(name+'.npz'),allow_pickle=False)
        with torch.no_grad(): head.weight.copy_(torch.tensor(w['weight'])); head.bias.copy_(torch.tensor(w['bias']))
        ts=time.perf_counter(); pred=predict(xe,encoder,head)>=r['selected']['threshold']; r.update(holdout=metrics(y,pred),mean_forward_ms=(time.perf_counter()-ts)*1000/len(test),per_document={d:metrics(y[[x[2]==d for x in test]],pred[[x[2]==d for x in test]]) for d in sorted({x[2] for x in test})})
    report.update(status='measured',elapsed_seconds=time.monotonic()-start); write(out/'report.json',report); print('FINAL',json.dumps(report),flush=True)
if __name__=='__main__':
    p=argparse.ArgumentParser(); [p.add_argument(x,type=Path) for x in ('data','checkpoint','hashes','output')]; a=p.parse_args(); run(a.data,a.checkpoint,a.hashes,a.output)
