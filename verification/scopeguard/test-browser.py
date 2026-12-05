"""Five frozen ScopeGuard risk scenarios through native Edge and real Qwen."""
import sys,os,json,time,hashlib,socket,subprocess,urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[2]
OUT=Path(sys.argv[1]).resolve();OUT.mkdir(parents=True,exist_ok=False)
raw=Path(__file__).with_name('fixtures.json').read_bytes()
assert hashlib.sha256(raw).hexdigest()=='be6edd8ea8f4bb5906d9d9a44ab7625542e0db53a7d30fe026317bfbf6958889'
fixtures=json.loads(raw)
if '--first-only' in sys.argv:fixtures=fixtures[:1]
with urllib.request.urlopen('http://127.0.0.1:11434/api/tags',timeout=5) as r:tags=json.load(r)['models']
digest=next(x['digest'] for x in tags if x['name']=='qwen3.5:0.8b')
assert digest=='de63045f29755d4721c09d54c9b45c2dadb644f4fd7d604d4cac90d96049971c'
with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
origin=f'http://127.0.0.1:{port}'
env={k:v for k,v in os.environ.items() if not k.startswith('UNFOG_EXPERIMENTAL_')}
env.update(UNFOG_PORT=str(port),UNFOG_MODEL='qwen3.5:0.8b')
proc=subprocess.Popen(['node','server.js'],cwd=ROOT,env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
report={'scope':'Authored revision pairs; simulated explicit reviewer selections, real Edge and upstream Qwen','fixtureSha256':hashlib.sha256(raw).hexdigest(),'modelDigest':digest,'cases':[]}
def save():(OUT/'results.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
def analyze(pg,source):
 pg.select_option('#mode','qwen');pg.fill('#request',source)
 with pg.expect_response(lambda r:r.url==origin+'/api/analyze',timeout=110000) as res:pg.click('#analyze')
 assert res.value.status==200
 data=res.value.json();assert data['model']=='qwen3.5:0.8b' and data['result']['source']==source
 pg.wait_for_function("!document.getElementById('analyze').disabled && document.getElementById('modeStatus').textContent.includes('Qwen clause classification')")
 return data['elapsedMs']
def assess(pg):
 with pg.expect_response(lambda r:r.url==origin+'/api/scopeguard',timeout=20000) as res:pg.click('#sg-assess')
 assert res.value.status==200,res.value.status
 data=res.value.json();assert data['approvalAutomation']=='locked' and data['status']=='advisory'
 pg.wait_for_selector('#sg-summary')
 return data
try:
 for _ in range(100):
  try:
   with urllib.request.urlopen(origin,timeout=1):break
  except OSError:time.sleep(.1)
 else:raise RuntimeError('Server unavailable')
 with sync_playwright() as p:
  edge=Path(os.environ['ProgramFiles(x86)'])/'Microsoft/Edge/Application/msedge.exe'
  browser=p.chromium.launch(executable_path=str(edge),headless=True)
  for f in fixtures:
   row={'id':f['id'],'passed':False};ctx=browser.new_context(viewport={'width':1440,'height':1000},permissions=['clipboard-read','clipboard-write']);pg=ctx.new_page();pg.set_default_timeout(7000)
   errors=[];reqs=[];pg.on('pageerror',lambda e:errors.append(str(e)));pg.on('request',lambda q:reqs.append(q.url));pg.on('dialog',lambda d:d.accept())
   try:
    pg.goto(origin)
    if f.get('before'):
     row['beforeMs']=analyze(pg,f['before']);pg.click('#tab-scopedna')
     for item in pg.locator('[data-sd-candidate]').all():
      if not f.get('review') or any(e in item.inner_text() for e in f['review']):item.locator('input').check()
     pg.fill('#sd-reviewer','synthetic-test-reviewer');pg.check('#sd-attest');pg.click('#sd-save');pg.wait_for_selector('[data-sd-baseline-id]')
    row['afterMs']=analyze(pg,f['after']);pg.click('#tab-scopeguard')
    assert 'Automated approval locked' in pg.locator('#sg-lock').inner_text()
    before=pg.evaluate("JSON.stringify([result,currentProject().sdHistory])");draft=pg.locator('#draft').input_value()
    if f.get('partial'):
     partial=assess(pg);assert not partial['completeRevision'];assert not any(r['kind'] in ['scope-removal','dependency-impact'] for r in partial['risks'])
     assert pg.locator('[data-sg-kind="identity-review"]').count()>0;row['partialPassed']=True
    if f.get('before'):
     pg.get_by_role('button',name='Review comparison settings in ScopeDNA').click();pg.check('#sd-complete');pg.click('#tab-scopeguard')
    data=assess(pg);cards=pg.locator('[data-sg-kind]')
    kinds=cards.evaluate_all("(els)=>els.map(e=>e.dataset.sgKind)")
    assert kinds==[x['kind'] for x in data['risks']]
    assert all(k in kinds for k in f['expect']) and not any(k in kinds for k in f['forbid']),(kinds,f)
    assert cards.count()==len(data['risks'])
    if 'unresolved-conflict' in kinds:assert kinds[0]=='unresolved-conflict'
    if 'dependency-impact' in kinds:assert kinds[0]=='dependency-impact'
    for i,risk in enumerate(data['risks']):
     card=cards.nth(i)
     for source in ['baseline','current']:
      assert card.locator('[data-sg-evidence="'+source+'"]').all_text_contents()==[e['text'] for e in risk['evidence'] if e['source']==source]
     for source in ['baseline','current']:
      links=[e for e in risk['evidence'] if e['source']==source]
      if links:
       card.get_by_role('button',name='View '+source+' source',exact=True).first.click()
       loc=card.locator('[data-sg-baseline-preview] mark') if source=='baseline' else pg.locator('#source mark')
       assert loc.inner_text()==links[0]['text']
     assert card.locator('[data-sg-question]').inner_text()==risk['question']
    if f.get('baselineEvidence'):
     dep=pg.locator('[data-sg-kind="dependency-impact"]');assert dep.locator('[data-sg-dependency]').count()==1
     assert f['baselineEvidence'] in dep.inner_text()
    if f.get('evidence'):
     assert any(f['evidence'] in e['text'] for r in data['risks'] for e in r['evidence'] if e['source']=='current')
    card=cards.first;question=card.locator('[data-sg-question]').inner_text();card.get_by_role('button',name='Copy question').click()
    pg.wait_for_function("document.getElementById('toast').textContent==='Copied to clipboard'");assert pg.evaluate('navigator.clipboard.readText()')==question
    card.get_by_role('button',name='Enter client answer').click();assert pg.evaluate("document.activeElement.id")== 'answer'
    assert pg.evaluate("JSON.stringify([result,currentProject().sdHistory])")==before and pg.locator('#draft').input_value()==draft
    assert sum(u.endswith('/api/analyze') for u in reqs)==(2 if f.get('before') else 1)
    pg.set_viewport_size({'width':390,'height':844});assert pg.evaluate('document.documentElement.scrollWidth<=innerWidth')
    assert not errors,errors
    assert all(u.startswith(origin+'/') for u in reqs)
    row['kinds']=list(dict.fromkeys(kinds));row['riskCount']=len(kinds);row['passed']=True
   except Exception as e:row['error']=str(e)
   finally:row['pageErrors']=errors;report['cases'].append(row);save();ctx.close();print(json.dumps(row),flush=True)
  browser.close()
finally:
 proc.terminate()
 try:proc.wait(timeout=5)
 except subprocess.TimeoutExpired:proc.kill();proc.wait()
report['summary']={'passed':sum(r['passed'] for r in report['cases']),'total':len(fixtures),'successfulAnalyses':sum('beforeMs' in r for r in report['cases'])+sum('afterMs' in r for r in report['cases'])}
save();print(json.dumps(report['summary']),flush=True)
sys.exit(0 if report['summary']['passed']==len(fixtures) else 1)
