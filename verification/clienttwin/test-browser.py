"""Five frozen ClientTwin briefs; real browser/Node/Ollama; no mock model."""
import sys,os,json,time,hashlib,socket,subprocess,urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[2]
OUT=Path(sys.argv[1]).resolve(); OUT.mkdir(parents=True,exist_ok=False)
FIX=Path(__file__).resolve().with_name('fixtures.json')
raw=FIX.read_bytes(); fixtures=json.loads(raw)
assert len(fixtures)==5 and hashlib.sha256(raw).hexdigest()=='9d3b515cc8a9db7f8dc388de3e7333df76982963ea27da9ce309c3877049d726'
with urllib.request.urlopen('http://127.0.0.1:11434/api/tags',timeout=5) as r: tags=json.load(r)['models']
digest=next(x['digest'] for x in tags if x['name']=='qwen3.5:0.8b')
assert digest=='de63045f29755d4721c09d54c9b45c2dadb644f4fd7d604d4cac90d96049971c'
with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
origin=f'http://127.0.0.1:{port}'
env={k:v for k,v in os.environ.items() if not k.startswith('UNFOG_EXPERIMENTAL_')}
env.update(UNFOG_PORT=str(port),UNFOG_MODEL='qwen3.5:0.8b')
proc=subprocess.Popen(['node','server.js'],cwd=ROOT,env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
report={'scope':'Repeated authored fixtures, real Edge/Node/Ollama; deterministic ClientTwin; not independent acceptance','fixtureSha256':hashlib.sha256(raw).hexdigest(),'modelDigest':digest,'cases':[]}
def save(): (OUT/'results.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
def analyze(pg,click,source):
 with pg.expect_response(lambda r:r.url==origin+'/api/analyze' and r.request.method=='POST',timeout=110000) as res:click()
 assert res.value.status==200
 data=res.value.json(); assert data['model']=='qwen3.5:0.8b' and data['result']['source']==source
 pg.wait_for_function("!document.getElementById('analyze').disabled && document.getElementById('modeStatus').textContent.includes('Qwen clause classification')",timeout=15000)
 return data['elapsedMs']
try:
 for _ in range(100):
  try:
   with urllib.request.urlopen(origin,timeout=1): break
  except OSError:time.sleep(.1)
 else:raise RuntimeError('Server unavailable')
 with sync_playwright() as p:
  edge=Path(os.environ['ProgramFiles(x86)'])/'Microsoft/Edge/Application/msedge.exe'
  browser=p.chromium.launch(executable_path=str(edge),headless=True)
  for f in fixtures:
   row={'id':f['id'],'passed':False};ctx=browser.new_context(viewport={'width':1440,'height':1000},permissions=['clipboard-read','clipboard-write']);pg=ctx.new_page()
   pg.set_default_timeout(5000)
   errors=[];reqs=[];pg.on('pageerror',lambda e:errors.append(str(e)));pg.on('request',lambda q:reqs.append(q.url));pg.on('dialog',lambda d:d.accept())
   try:
    pg.goto(origin);pg.select_option('#mode','qwen');pg.fill('#request',f['source'])
    row['modelMs']=analyze(pg,lambda:pg.click('#analyze'),f['source'])
    before=pg.evaluate("JSON.stringify(result)"); draft=pg.locator('#draft').input_value()
    pg.click('#tab-clienttwin')
    panel=pg.locator('#clienttwin');assert panel.is_visible()
    cards=panel.locator('[data-ct-field]')
    assert cards.count()>0
    card=panel.locator('[data-ct-field="'+f['field']+'"]').filter(has_text=f['phrase'] or 'No source evidence').first
    assert card.is_visible()
    assert card.locator('[data-ct-alternative]').count()==2
    for c in cards.all():
     assert c.locator('[data-ct-alternative]').count()==2
     assert all('Hypothetical' in x.inner_text() for x in c.locator('[data-ct-alternative]').all())
     for forbidden in f.get('forbid',[]):assert forbidden.lower() not in c.locator('[data-ct-evidence]').inner_text().lower()
    if f.get('noProvider'):assert panel.locator('[data-ct-field="Payment provider"]').count()==0
    if f['phrase']:
     evidence=card.locator('[data-ct-evidence]').inner_text()
     card.get_by_role('button',name='View source').click()
     assert pg.locator('#source mark').inner_text()==evidence
    question=card.locator('[data-ct-question]').inner_text()
    card.get_by_role('button',name='Copy question').click()
    pg.wait_for_function("document.getElementById('toast').textContent==='Copied to clipboard'")
    assert pg.evaluate("navigator.clipboard.readText()")==question
    card.get_by_role('button',name='Enter client answer').click()
    assert pg.evaluate("document.activeElement.id")=='answer' and pg.locator('#answer').input_value()==''
    assert pg.evaluate("JSON.stringify(result)")==before and pg.locator('#draft').input_value()==draft
    row['advisories']=cards.count()
    if f.get('answer'):
     pg.fill('#answer',f['answer'])
     combined=f['source']+'\n\nClient clarification:\n'+f['answer']
     row['clarificationMs']=analyze(pg,lambda:pg.click('#revalidate'),combined)
     pg.click('#tab-clienttwin')
     assert panel.locator('[data-ct-field="Budget"][data-ct-origin="missing"]').count()==0
     assert pg.evaluate("result.confirmed.some(r=>r.field==='Budget'&&r.evidence.includes('18000'))")
     row['clarificationPassed']=True
    pg.set_viewport_size({'width':390,'height':844})
    assert pg.evaluate('document.documentElement.scrollWidth<=innerWidth')
    assert not errors,errors
    assert all(u.startswith(origin+'/') for u in reqs)
    row['passed']=True
   except Exception as e:row['error']=str(e)
   finally:
    row['pageErrors']=errors;report['cases'].append(row);save();ctx.close();print(json.dumps(row),flush=True)
  browser.close()
finally:
 proc.terminate()
 try:proc.wait(timeout=5)
 except subprocess.TimeoutExpired:proc.kill();proc.wait()
report['summary']={'passed':sum(x['passed'] for x in report['cases']),'total':5,'successfulAnalyses':sum('modelMs'in x for x in report['cases'])+sum('clarificationMs'in x for x in report['cases'])}
save();print(json.dumps(report['summary']),flush=True)
sys.exit(0 if report['summary']['passed']==5 else 1)
