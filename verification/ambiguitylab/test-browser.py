"""Real Edge / Node / Ollama verification of the frozen AmbiguityLab pilot."""
import sys,os,json,time,hashlib,socket,subprocess,urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[2]
OUT=Path(sys.argv[1]).resolve();OUT.mkdir(parents=True,exist_ok=False)
FIX=Path(__file__).with_name('fixtures.json');raw=FIX.read_bytes()
assert hashlib.sha256(raw).hexdigest()=='20c435a224edc8a7178b85398b61cb9709162e719ec187e14e0814ae4fa7dac1'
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
report={'scope':'Repeated authored briefs; real upstream Qwen; deterministic AmbiguityLab; not independent acceptance','fixtureSha256':hashlib.sha256(raw).hexdigest(),'modelDigest':digest,'cases':[]}
def save():(OUT/'results.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
def analyze(pg,action,source):
 with pg.expect_response(lambda r:r.url==origin+'/api/analyze',timeout=110000) as res:action()
 assert res.value.status==200
 data=res.value.json();assert data['model']=='qwen3.5:0.8b' and data['result']['source']==source
 pg.wait_for_function("!document.getElementById('analyze').disabled && document.getElementById('modeStatus').textContent.includes('Qwen clause classification')")
 return data['elapsedMs']
try:
 for _ in range(100):
  try:
   with urllib.request.urlopen(origin,timeout=1):break
  except OSError:time.sleep(.1)
 else:raise RuntimeError('Server not available')
 with sync_playwright() as p:
  edge=Path(os.environ['ProgramFiles(x86)'])/'Microsoft/Edge/Application/msedge.exe'
  browser=p.chromium.launch(executable_path=str(edge),headless=True)
  for f in fixtures:
   row={'id':f['id'],'passed':False};ctx=browser.new_context(viewport={'width':1440,'height':1000},permissions=['clipboard-read','clipboard-write']);pg=ctx.new_page()
   pg.set_default_timeout(5000);errors=[];reqs=[]
   pg.on('pageerror',lambda e:errors.append(str(e)));pg.on('request',lambda q:reqs.append(q.url));pg.on('dialog',lambda d:d.accept())
   try:
    pg.goto(origin);pg.select_option('#mode','qwen');pg.fill('#request',f['source'])
    row['modelMs']=analyze(pg,lambda:pg.click('#analyze'),f['source'])
    before=pg.evaluate('JSON.stringify(result)');draft=pg.locator('#draft').input_value();checks=pg.locator('#deliverables').inner_text()
    pg.click('#tab-ambiguitylab');panel=pg.locator('#ambiguitylab');assert panel.is_visible()
    cards=panel.locator('[data-al-kind]')
    actual=sorted([[c.get_attribute('data-al-kind'),c.get_attribute('data-al-field')] for c in cards.all()])
    assert actual==sorted(f['expect']),(actual,f['expect'])
    if not actual:assert 'No supported findings' in panel.inner_text()
    for c in cards.all():
     evidence=c.locator('[data-al-evidence]').all_text_contents()
     assert evidence and all(x in f['source'] for x in evidence)
     if len(evidence)>1:
      c.get_by_role('button',name='Highlight all evidence',exact=True).click()
      assert pg.locator('#source mark').all_text_contents()==evidence
      assert pg.locator('#source').text_content()==f['source']
      row['pairedHighlight']=True
     for i,ev in enumerate(evidence):
      c.get_by_role('button',name='View source '+str(i+1),exact=True).click()
      assert pg.locator('#source mark').all_text_contents()==[ev]
     pg.click('#clearHighlight');assert pg.locator('#source mark').count()==0
     question=c.locator('[data-al-question]').inner_text()
     c.get_by_role('button',name='Copy question',exact=True).click()
     assert pg.evaluate('navigator.clipboard.readText()')==question
     c.get_by_role('button',name='Enter client answer',exact=True).click()
     assert pg.evaluate('document.activeElement.id')=='answer' and pg.locator('#answer').input_value()==''
    assert pg.evaluate('JSON.stringify(result)')==before and pg.locator('#draft').input_value()==draft and pg.locator('#deliverables').inner_text()==checks
    row['findings']=len(actual)
    if f.get('answer'):
     pg.fill('#answer',f['answer']);combined=f['source']+'\n\nClient clarification:\n'+f['answer']
     row['clarificationMs']=analyze(pg,lambda:pg.click('#revalidate'),combined)
     assert panel.is_visible()
     assert panel.locator('[data-al-kind="'+f['resolved']+'"]').count()==0
     assert panel.locator('[data-al-kind="vague-expectation"]').count()>0
     row['clarificationPassed']=True
    # Verify both advisory modules coexist without an extra API call.
    n=sum(u.endswith('/api/analyze') for u in reqs)
    pg.click('#tab-clienttwin');assert pg.locator('#clienttwin').is_visible()
    pg.click('#tab-ambiguitylab');assert panel.is_visible()
    assert sum(u.endswith('/api/analyze') for u in reqs)==n
    pg.set_viewport_size({'width':390,'height':844});assert pg.evaluate('document.documentElement.scrollWidth<=innerWidth')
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
report['summary']={'passed':sum(x['passed'] for x in report['cases']),'total':len(fixtures),'successfulAnalyses':sum('modelMs'in x for x in report['cases'])+sum('clarificationMs'in x for x in report['cases']),'findings':sum(x.get('findings',0) for x in report['cases'])}
save();print(json.dumps(report['summary']),flush=True)
sys.exit(0 if report['summary']['passed']==len(fixtures) else 1)
