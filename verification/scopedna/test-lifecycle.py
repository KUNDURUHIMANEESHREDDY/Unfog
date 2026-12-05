"""ScopeDNA lifecycle: real Edge and Ollama, isolated test profile."""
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

A='Build a museum website. Include notifications.'
B='Build a workshop website. Include search.'
EDIT='Build a museum website. Include email notifications.'
def analyze(pg,source,ok=True):
 pg.select_option('#mode','qwen');pg.fill('#request',source)
 with pg.expect_response(lambda r:r.url==origin+'/api/analyze',timeout=110000) as res:pg.click('#analyze')
 assert res.value.status==(200 if ok else 503),res.value.status
 pg.wait_for_function("!document.getElementById('analyze').disabled")
 assert pg.evaluate('result.source')==source
 pg.click('#tab-scopedna')
def review(pg):
 for box in pg.locator('[data-sd-candidate] input').all():box.check()
 pg.fill('#sd-reviewer','synthetic-test-reviewer');pg.check('#sd-attest')
def save(pg,revision):
 review(pg);pg.click('#sd-save')
 pg.wait_for_function("(n)=>document.getElementById('sd-baseline').textContent.includes('Revision '+n)",arg=revision)
def compare(pg):
 pg.check('#sd-complete');pg.click('#sd-compare');pg.wait_for_selector('[data-sd-comparison="complete"]')
def rows(pg):return pg.locator('[data-sd-baseline-id]').all_text_contents()
def project(pg,i):pg.locator('#projectTabs button').nth(i).click()
def storage(pg,enabled):
 pg.locator('#persistWorkspace').evaluate("(el,v)=>{el.checked=v;el.dispatchEvent(new Event('change',{bubbles:true}))}",enabled)
edge=Path(os.environ['ProgramFiles(x86)'])/'Microsoft/Edge/Application/msedge.exe'
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=str(edge),headless=True)
 ctx=browser.new_context(viewport={'width':1440,'height':1000})
 pg=ctx.new_page();pg.set_default_timeout(7000)
 errors=[];api=[];pg.on('pageerror',lambda e:errors.append(str(e)));pg.on('request',lambda r:api.append(r.url) if r.url.endswith('/api/analyze') else None);pg.on('dialog',lambda d:d.accept())
 with server(model):
  pg.goto(origin)
  def session():
   analyze(pg,A);save(pg,1)
   assert pg.evaluate("localStorage.getItem('unfog.workspace.v1')===null")
   pg.reload();assert pg.evaluate('result===null')
  check('Session-only baseline disappears on reload',session)
  def mapping():
   analyze(pg,A);save(pg,1);old=next(r.split(' | ')[0] for r in rows(pg) if 'notifications' in r)
   analyze(pg,EDIT);compare(pg)
   assert pg.locator('[data-sd-change="unresolved"]').count()==2
   review(pg);assert pg.locator('#sd-save').is_disabled()
   select=pg.locator('[data-sd-match="'+old+'"]')
   select.select_option(label='Features | Include email notifications.')
   assert pg.locator('[data-sd-comparison]').count()==0
   assert not pg.locator('#sd-attest').is_checked()
   compare(pg);assert pg.locator('[data-sd-change="modifications"]').get_attribute('data-sd-id')==old
   save(pg,2);assert any(x.startswith(old+' |') and 'email notifications' in x for x in rows(pg))
   assert pg.locator('[data-sd-history-revision]').count()==2
   pg.locator('[data-sd-history-revision="1"]').click()
   assert 'Include notifications.' in pg.locator('#sd-history-detail').inner_text()
  check('Explicit mapping retains identity and revision history',mapping)
  def isolate():
   first=rows(pg);pg.click('#newProject');analyze(pg,B);assert not rows(pg);save(pg,1);second=rows(pg);assert first!=second
   n=len(api);project(pg,0);assert rows(pg)==first;project(pg,1);assert rows(pg)==second;assert len(api)==n
  check('Project switching isolates baselines with no extra inference',isolate)
  def persist():
   storage(pg,True);pg.wait_for_function("localStorage.getItem('unfog.workspace.v1')!==null")
   n=len(api);before=rows(pg);pg.reload();pg.wait_for_selector('[data-sd-baseline-id]')
   assert rows(pg)==before;project(pg,0);pg.wait_for_selector('[data-sd-baseline-id]')
   assert pg.locator('[data-sd-history-revision]').count()==2 and len(api)==n
   saved=pg.evaluate("JSON.parse(localStorage.getItem('unfog.workspace.v1'))")
   assert sorted(len(x['sdHistory']) for x in saved['projects'])==[1,2]
  check('Opt-in storage restores verified project histories',persist)
  def stale():
   compare(pg);review(pg);assert not pg.locator('#sd-save').is_disabled()
   pg.fill('#request',EDIT+' Include search.')
   assert pg.locator('[data-sd-comparison]').count()==0 and pg.locator('#sd-save').is_disabled()
   pg.fill('#request',EDIT);assert pg.locator('#sd-save').is_disabled()
   compare(pg);review(pg)
   old=pg.locator('#sd-save').element_handle();project(pg,1);old.evaluate('(el)=>el.click()')
   assert 'Revision 1' in pg.locator('#sd-baseline').inner_text()
   project(pg,0);assert 'Revision 2' in pg.locator('#sd-baseline').inner_text()
  check('Source edits and detached controls invalidate stale comparisons',stale)
  def replacement():
   compare(pg);review(pg);pg.click('#example')
   assert pg.locator('[data-sd-comparison]').count()==0 and pg.locator('#sd-save').is_disabled()
   pg.fill('#request',EDIT)
  check('Programmatic example replacement invalidates review',replacement)
  def corrupt():
   raw=pg.evaluate("localStorage.getItem('unfog.workspace.v1')")
   pg.evaluate('''raw=>{const data=JSON.parse(raw);data.projects.find(p=>p.id===data.activeProjectId).sdHistory[0].reviewedBy='tampered';localStorage.setItem('unfog.workspace.v1',JSON.stringify(data));}''',raw)
   pg.reload();pg.wait_for_selector('text=Saved history could not be verified.')
   assert not rows(pg) and pg.locator('#sd-save').count()==0
   pg.evaluate("raw=>localStorage.setItem('unfog.workspace.v1',raw)",raw)
   pg.reload();pg.wait_for_selector('[data-sd-baseline-id]')
   assert 'Revision 2' in pg.locator('#sd-baseline').inner_text()
  check('Corrupt persisted history fails closed and valid history restores',corrupt)

  def conflict():
   second=ctx.new_page();second.goto(origin);second.click('#newProject')
   pg.wait_for_function("!document.getElementById('persistWorkspace').checked")
   assert 'paused' in pg.locator('#storageStatus').inner_text().lower()
   second.close();assert 'Revision 2' in pg.locator('#sd-baseline').inner_text()
   storage(pg,True)
  check('Cross-tab conflict pauses writes without changing baseline',conflict)
 with server(missing):
  def fail():
   analyze(pg,B,False)
   assert 'Revision 2' in pg.locator('#sd-baseline').inner_text()
   assert pg.locator('#sd-save').count()==0 and pg.locator('[data-sd-comparison]').count()==0
   assert pg.evaluate("result.extractionMode==='review-only'&&result.confirmed.length===0")
  check('Actual unavailable model preserves baseline and blocks comparison',fail)
 with server(model):
  def recover():
   analyze(pg,EDIT);compare(pg);assert 'Revision 2' in pg.locator('#sd-baseline').inner_text()
   storage(pg,False);assert pg.evaluate("localStorage.getItem('unfog.workspace.v1')===null")
   pg.reload();assert pg.evaluate('result===null')
  check('Model recovery and opt-out erasure',recover)
 assert not errors,errors
 check('No browser JavaScript errors',lambda:None)
 browser.close()
report['summary']={'passed':sum(x['passed'] for x in report['checks']),'total':len(report['checks']),'apiRequests':len(api),'pageErrors':errors}
(OUT/'results.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
print(json.dumps(report['summary']),flush=True)
