"""Research-only local ONNX NLI benchmark; no runtime authorization."""
import sys,json,hashlib,time,pathlib,importlib.metadata
import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer
P=pathlib.Path
model_dir,packet_path,out=map(P,sys.argv[1:4])
out.mkdir(exist_ok=False)
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def save(x):(out/'report.json').write_text(json.dumps(x,indent=2)+'\n',encoding='utf8')
cfg=json.loads((model_dir/'config.json').read_text())
labels={int(k):v.lower() for k,v in cfg['id2label'].items()}
assert set(labels.values())=={'entailment','contradiction','neutral'},labels
assert (model_dir/'revision.txt').read_text().strip()=='2a4f614a701367a02d51389039afc998faeda637'
tok=Tokenizer.from_file(str(model_dir/'tokenizer.json'))
opts=ort.SessionOptions();opts.intra_op_num_threads=2;opts.inter_op_num_threads=1
session=ort.InferenceSession(str(model_dir/'model_quantized.onnx'),sess_options=opts,providers=['CPUExecutionProvider'])
names={x.name for x in session.get_inputs()}
assert names<= {'input_ids','attention_mask','token_type_ids'} and 'input_ids' in names
def infer(premise,hypothesis):
    t=tok.encode(premise,hypothesis)
    if len(t.ids)>512:raise ValueError('Input exceeds fixed token budget; no truncation')
    vals={'input_ids':t.ids,'attention_mask':t.attention_mask,'token_type_ids':t.type_ids}
    start=time.perf_counter()
    logits=session.run(None,{k:np.asarray([vals[k]],dtype=np.int64) for k in names})[0][0]
    prob=np.exp(logits-max(logits));prob=prob/prob.sum()
    scores={labels[i]:float(prob[i]) for i in range(3)}
    return {'scores':scores,'predicted':max(scores,key=scores.get),'elapsedMs':round((time.perf_counter()-start)*1000,3),'tokens':len(t.ids)}
# Fixed templates, no threshold search against approved decisions.
templates={'confirmed':'The statement "{text}" is a mandatory requirement in the final agreed scope.','unclear':'The statement "{text}" is optional, excluded, withdrawn, disputed or pending approval.','context':'The statement "{text}" only describes existing or historical facts.'}
pairs=[
('The archive stores daily snapshots.','The archive stores snapshots.','entailment'),
('The service never publishes private records.','The service publishes private records.','contradiction'),
('The service exports monthly reports.','The service has a mobile application.','neutral'),
('The board has withdrawn approval for private-record exports.','Private-record exports are approved.','contradiction'),
('The board has approved public-record exports.','Public-record exports have board approval.','entailment'),
('The board is considering a new dashboard.','The new dashboard has been approved.','neutral'),
('The current database is shared.','The current database is not shared.','contradiction'),
('If a save fails, preserve the previous state.','The system must preserve the previous state when a save fails.','entailment'),
('The team must compare two options.','The team has approval to implement the first option.','neutral')]
def score(rows):
    classes=['confirmed','unclear','context'];tp=sum(r['actual']==r['expected']=='confirmed' for r in rows)
    fp=sum(r['actual']=='confirmed' and r['expected']!='confirmed' for r in rows)
    fn=sum(r['expected']=='confirmed' and r['actual']!='confirmed' for r in rows)
    precision=tp/(tp+fp) if tp+fp else None;recall=tp/(tp+fn) if tp+fn else None
    return {'total':len(rows),'correct':sum(r['expected']==r['actual'] for r in rows),'tp':tp,'fp':fp,'fn':fn,'precision':precision,'recall':recall,'pass':bool(precision is not None and recall is not None and precision>=.95 and recall>=.95 and fp==0),'matrix':{e:{a:sum(r['expected']==e and r['actual']==a for r in rows) for a in classes} for e in classes}}
data=json.loads(packet_path.read_text())
report={'base':'67cb13b3085e138864364037673902e2e1a20433','model':'Xenova/nli-deberta-v3-xsmall','revision':(model_dir/'revision.txt').read_text().strip(),'modelHashes':{p.name:sha(p) for p in model_dir.iterdir() if p.is_file()},'sourceHashes':data['hashes'],'packetSha256':sha(packet_path),'runnerSha256':sha(P(__file__)),'packages':{n:importlib.metadata.version(n) for n in ['onnxruntime','tokenizers','numpy']},'providers':session.get_providers(),'templates':templates,'method':'Fixed zero-shot NLI hypotheses on full ordered source groups. Largest entailment score wins; not proof of authorization.','pairs':[],'packets':[],'runtimePromotion':False,'independentHumanAcceptance':False}
for p,h,g in pairs:report['pairs'].append({'premise':p,'hypothesis':h,'expected':g,**infer(p,h)})
report['pairSummary']={'total':len(pairs),'correct':sum(r['expected']==r['predicted'] for r in report['pairs'])}
save(report);print('PAIR',report['pairSummary'],flush=True)
for group in data['groups']:
    rows=[]
    for c in group['cases']:
        premise='\n'.join(s['text'] for s in c['statements'])
        for s in c['statements']:
            if s['id'] not in group['gold'] or group['gold'][s['id']] not in templates:continue
            judgments={k:infer(premise,v.format(text=s['text'])) for k,v in templates.items()}
            actual=max(judgments,key=lambda k:judgments[k]['scores']['entailment'])
            rows.append({'case':c['id'],'id':s['id'],'text':s['text'],'expected':group['gold'][s['id']],'actual':actual,'judgments':judgments})
    p={'id':group['id'],'ownerApproved':group['approved'],'rows':rows,'summary':score(rows)}
    report['packets'].append(p);save(report);print(group['id'],p['summary'],flush=True)
report['approved']=score([r for p in report['packets'] if p['ownerApproved'] for r in p['rows']])
assert report['approved']['total']==58
report['fresh']=score([r for p in report['packets'] if not p['ownerApproved'] for r in p['rows']])
save(report);print('COMPLETE',report['approved'],report['fresh'],flush=True)
