"""ScopeGuard lifecycle: real Edge and Ollama, isolated test profile."""
from pathlib import Path
from contextlib import contextmanager
import os,sys,json,socket,time,urllib.request,subprocess,hashlib
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[2]
OUT=Path(sys.argv[1]).resolve();OUT.mkdir(parents=True,exist_ok=False)
report={'scope':'Native Edge, real local Ollama; authored lifecycle scenarios','checks':[]}
def check(name,fn):
 try:fn();report['checks'].append({'name':name,'passed':True})
 except Exception as e:report['checks'].append({'name':name,'passed':False,'error':str(e)});raise
 finally:
  (OUT/'results.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
  print(json.dumps(report['checks'][-1]),flush=True)
with urllib.request.urlopen('http://127.0.0.1:11434/api/tags',timeout=5) as r:tags=json.load(r)['models']
model='qwen3.5:0.8b';missing='qwen-unfog-test-missing:uninstalled'
report['modelDigest']=next(x['digest'] for x in tags if x['name']==model)
assert missing not in {x['name'] for x in tags}
with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
origin=f'http://127.0.0.1:{port}'
@contextmanager
def server(tag):
 env={k:v for k,v in os.environ.items() if not k.startswith('UNFOG_EXPERIMENTAL_')}
 env.update(UNFOG_PORT=str(port),UNFOG_MODEL=tag)
 proc=subprocess.Popen(['node','server.js'],cwd=ROOT,env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
 try:
  for _ in range(100):
   try:
    with urllib.request.urlopen(origin,timeout=1):break
   except OSError:time.sleep(.1)
  else:raise RuntimeError('Server unavailable')
  yield
 finally:
  proc.terminate()
  try:proc.wait(timeout=5)
  except subprocess.TimeoutExpired:proc.kill();proc.wait()


A='Build a museum website. Include search.'
B=A+' Include online payments.'
OTHER='Build a workshop website. Include notifications.'
def analyze(pg,source,ok=True):
 pg.select_option('#mode','qwen');pg.fill('#request',source)
 with pg.expect_response(lambda r:r.url==origin+'/api/analyze',timeout=110000) as res:pg.click('#analyze')
 assert res.value.status==(200 if ok else 503),res.value.status
 pg.wait_for_function("!document.getElementById('analyze').disabled")
 assert pg.evaluate('result.source')==source
def assess(pg):
 pg.click('#tab-scopeguard')
 with pg.expect_response(lambda r:r.url==origin+'/api/scopeguard') as res:pg.click('#sg-assess')
 assert res.value.status==200
 data=res.value.json();assert data['approvalAutomation']=='locked' and data['status']=='advisory'
 pg.wait_for_selector('#sg-summary')
 assert pg.locator('[data-sg-kind]').count()==len(data['risks'])
 return data
def history(pg):return pg.evaluate('JSON.stringify(currentProject().sdHistory||[])')
def save(pg,n):
 pg.click('#tab-scopedna')
 if n>1:
  pg.check('#sd-complete');pg.click('#sd-compare');pg.wait_for_selector('[data-sd-comparison="complete"]')
 for box in pg.locator('[data-sd-candidate] input').all():box.check()
 pg.fill('#sd-reviewer','synthetic-test-reviewer');pg.check('#sd-attest');pg.click('#sd-save')
 pg.wait_for_function("(n)=>document.getElementById('sd-baseline').textContent.includes('Revision '+n)",arg=n)
def project(pg,i):pg.locator('#projectTabs button').nth(i).click()
def storage(pg,v):pg.locator('#persistWorkspace').evaluate("(el,v)=>{el.checked=v;el.dispatchEvent(new Event('change',{bubbles:true}))}",v)
def kinds(data):return {r['kind'] for r in data['risks']}
edge=Path(os.environ['ProgramFiles(x86)'])/'Microsoft/Edge/Application/msedge.exe'
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=str(edge),headless=True)
 ctx=browser.new_context(viewport={'width':1440,'height':1000})
 pg=ctx.new_page();pg.set_default_timeout(8000)
 errors=[];api=[];pg.on('pageerror',lambda e:errors.append(str(e)));pg.on('request',lambda r:api.append(r.url) if r.url.endswith('/api/analyze') else None);pg.on('dialog',lambda d:d.accept())
 with server(model):
  pg.goto(origin)
  def setup():
   analyze(pg,A);save(pg,1);analyze(pg,B)
   d=assess(pg);assert 'scope-expansion' in kinds(d);assert not d['completeRevision']
   assert pg.evaluate("localStorage.getItem('unfog.workspace.v1')===null")
  check('Initial review and partial revision assessment',setup)
  def advance():
   old=history(pg);save(pg,2);assert history(pg)!=old
   d=assess(pg);assert 'scope-expansion' not in kinds(d)
   assert d['baselineFingerprint']==json.loads(history(pg))[-1]['fingerprint']
   assert 'Reviewed revision 2' in pg.locator('#sg-context').inner_text()
  check('Explicit baseline advancement removes previous expansion finding',advance)
  def clarify():
   h=history(pg);card=pg.locator('[data-sg-kind="open-decision"]').filter(has_text='Budget').first
   card.get_by_role('button',name='Enter client answer').click()
   pg.fill('#answer','The approved budget is INR 18000.')
   with pg.expect_response(lambda r:r.url==origin+'/api/analyze',timeout=110000) as res:pg.click('#revalidate')
   assert res.value.status==200
   pg.wait_for_function("!document.getElementById('analyze').disabled")
   assert pg.locator('#scopeguard').is_visible()
   assert not pg.locator('[data-sg-kind]').count()
   d=assess(pg);assert not any(r['kind']=='open-decision' and r['field']=='Budget' for r in d['risks'])
   assert history(pg)==h
  check('Actual clarification reanalysis clears resolved budget question without baseline mutation',clarify)
  def isolate():
   old=history(pg);pg.click('#newProject');analyze(pg,OTHER);d=assess(pg)
   assert d['baselineFingerprint'] is None and 'baseline-missing' in kinds(d)
   assert 'scope-expansion' not in kinds(d);assert not pg.locator('[data-sg-evidence="baseline"]').count()
   n=len(api);project(pg,0);d=assess(pg);assert history(pg)==old and d['baselineFingerprint']==json.loads(old)[-1]['fingerprint']
   assert len(api)==n
  check('Project isolation and recomputation without additional inference',isolate)
  def delay():
   # Capture a genuine completed server response, but delay its delivery at the browser seam.
   pg.click('#tab-scopeguard');held=[]
   def hold(route):held.append((route,route.fetch()))
   pg.route('**/api/scopeguard',hold);pg.click('#sg-assess')
   pg.wait_for_function("document.getElementById('sg-status').textContent.includes('Assessing')")
   for _ in range(100):
    if held:break
    pg.wait_for_timeout(20)
   assert held and held[0][1].status==200
   project(pg,1);pg.click('#tab-scopeguard')
   route,response=held.pop();route.fulfill(response=response);pg.unroute('**/api/scopeguard',hold)
   pg.wait_for_timeout(150);assert not pg.locator('[data-sg-kind]').count()
   d=assess(pg);assert d['baselineFingerprint'] is None
   project(pg,0);assess(pg)
  check('Delayed real response rejected after switching projects',delay)
  def stale():
   old=pg.locator('[data-sg-kind] button').first.element_handle()
   s=pg.locator('#request').input_value();pg.fill('#request',s+' Include search.')
   assert not pg.locator('[data-sg-kind]').count() and pg.locator('#sg-assess').is_disabled()
   old.evaluate('(el)=>el.click()');assert not pg.locator('[data-sg-kind]').count()
   pg.fill('#request',s);assess(pg)
  check('Source edits clear findings and detached controls cannot act',stale)
  def persist():
   old=history(pg);storage(pg,True);pg.wait_for_function("localStorage.getItem('unfog.workspace.v1')!==null")
   n=len(api);pg.reload();pg.click('#tab-scopeguard');pg.wait_for_selector('#sg-assess')
   assert not pg.locator('[data-sg-kind]').count()
   d=assess(pg);assert history(pg)==old and d['baselineFingerprint']==json.loads(old)[-1]['fingerprint'];assert len(api)==n
  check('Opt-in restoration validates history and recomputes risks',persist)
 with server(missing):
  def fail():
   old=history(pg);analyze(pg,B,False);pg.click('#tab-scopeguard')
   assert 'unavailable' in pg.locator('#sg-status').inner_text().lower()
   assert not pg.locator('[data-sg-kind]').count() and not pg.locator('#sg-assess').count()
   assert history(pg)==old and pg.evaluate("result.extractionMode==='review-only'&&result.confirmed.length===0")
  check('Real unavailable-model failure clears findings and preserves baseline',fail)
 with server(model):
  def recover():
   analyze(pg,B);d=assess(pg);assert 'scope-expansion' not in kinds(d)
   assert d['baselineFingerprint']==json.loads(history(pg))[-1]['fingerprint']
   storage(pg,False);assert pg.evaluate("localStorage.getItem('unfog.workspace.v1')===null")
   pg.reload();assert pg.evaluate('result===null')
  check('Restored model recovers assessment and opt-out erases storage',recover)
 check('Zero browser JavaScript errors',lambda: (_ for _ in ()).throw(AssertionError(errors)) if errors else None)
 browser.close()
report['summary']={'passed':sum(x['passed'] for x in report['checks']),'total':len(report['checks']),'apiRequests':len(api),'pageErrors':errors}
(OUT/'results.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
print(json.dumps(report['summary']),flush=True)
