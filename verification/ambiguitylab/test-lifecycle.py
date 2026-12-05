"""AmbiguityLab workspace lifecycle: real Edge and Ollama, isolated test profile."""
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
A='Build a museum catalogue website. The deadline is 2027-06-12. The deadline is 2027-07-15.'
B='Build a workshop registration portal. Need it ASAP.'
def analyze(pg,source,ok=True):
 pg.select_option('#mode','qwen');pg.fill('#request',source)
 with pg.expect_response(lambda r:r.url==origin+'/api/analyze',timeout=110000) as res:pg.click('#analyze')
 assert res.value.status==(200 if ok else 503),res.value.status
 pg.wait_for_function("!document.getElementById('analyze').disabled")
 assert pg.evaluate('result.source')==source
 pg.click('#tab-ambiguitylab')
def cards(pg):return pg.locator('#ambiguitylab [data-al-field]').all_text_contents()
def project(pg,i):pg.locator('#projectTabs button').nth(i).click()
def assert_field(pg,f):assert pg.locator('#ambiguitylab [data-al-field="'+f+'"]').count()>0
edge=Path(os.environ['ProgramFiles(x86)'])/'Microsoft/Edge/Application/msedge.exe'
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=str(edge),headless=True)
 ctx=browser.new_context(viewport={'width':1440,'height':1000})
 pg=ctx.new_page();pg.set_default_timeout(7000)
 errors=[];api=[];pg.on('pageerror',lambda e:errors.append(str(e)));pg.on('request',lambda r:api.append(r.url) if r.url.endswith('/api/analyze') else None);pg.on('dialog',lambda d:d.accept())
 with server(model):
  pg.goto(origin)
  def session():
   analyze(pg,A);assert_field(pg,'Deadline')
   assert pg.evaluate("localStorage.getItem('unfog.workspace.v1')===null")
   pg.reload();assert pg.evaluate('result===null');assert not cards(pg)
  check('Session-only reload clears advisory and source',session)
  def switches():
   analyze(pg,A);assert_field(pg,'Deadline')
   first=cards(pg);pg.get_by_role('button',name='Highlight all evidence',exact=True).click();assert pg.locator('#source mark').count()==2
   old=pg.get_by_role('button',name='Highlight all evidence',exact=True).element_handle();pg.click('#newProject');assert not cards(pg) and pg.evaluate('result===null') and pg.locator('#source mark').count()==0
   analyze(pg,B);assert_field(pg,'Delivery timing');second=cards(pg);assert first!=second
   assert pg.locator('#ambiguitylab [data-al-field="Design expectations"]').count()==0
   n=len(api);project(pg,0);assert cards(pg)==first and pg.evaluate('result.source')==A
   project(pg,1);assert cards(pg)==second and pg.evaluate('result.source')==B
   assert len(api)==n
   old.evaluate('(el)=>el.click()');assert pg.locator('#source').text_content()==B and pg.locator('#source mark').count()==0
  check('Project switching isolates advisory and requires no inference',switches)
  def persist():
   pg.locator('#persistWorkspace').evaluate("(el)=>{el.checked=true;el.dispatchEvent(new Event('change',{bubbles:true}))}")
   pg.wait_for_function("localStorage.getItem('unfog.workspace.v1')!==null")
   before=cards(pg);n=len(api);pg.reload()
   assert pg.locator('#ambiguitylab').is_visible() and cards(pg)==before and len(api)==n
   project(pg,0);assert_field(pg,'Deadline');assert pg.evaluate('result.source')==A
   saved=pg.evaluate("JSON.parse(localStorage.getItem('unfog.workspace.v1'))")
   assert len(saved['projects'])==2 and all('advisory' not in q and 'clienttwin' not in q and 'ambiguitylab' not in q for q in saved['projects'])
  check('Opt-in reload restores two projects and recomputes advisory',persist)
  def conflict():
   second=ctx.new_page();second.goto(origin)
   # Second tab changes the workspace using normal UI.
   second.click('#newProject');second.wait_for_timeout(300)
   pg.wait_for_function("!document.getElementById('persistWorkspace').checked")
   assert 'paused' in pg.locator('#storageStatus').inner_text().lower()
   assert_field(pg,'Deadline')
   second.close()
  check('Cross-tab write pauses persistence without corrupting advisory',conflict)
  def erase():
   # Enable again, then explicitly opt out; dialog auto accepted.
   for checked in (True,False):
    pg.locator('#persistWorkspace').evaluate("(el,v)=>{el.checked=v;el.dispatchEvent(new Event('change',{bubbles:true}))}",checked)
   assert pg.evaluate("localStorage.getItem('unfog.workspace.v1')===null")
   pg.reload();assert pg.evaluate('result===null') and not cards(pg)
   analyze(pg,A);assert_field(pg,'Deadline');pg.get_by_role('button',name='Highlight all evidence',exact=True).click();assert pg.locator('#source mark').count()==2
  check('Opt-out erases persisted workspace and reload clears advisory',erase)
 with server(missing):
  def fail():
   analyze(pg,B,False)
   assert pg.evaluate("result.extractionMode==='review-only'&&result.confirmed.length===0&&result.checklist.length===0")
   assert pg.locator('#source mark').count()==0 and pg.locator('#source').text_content()==B
   assert not cards(pg) and 'review-only' in pg.locator('#ambiguitylab').inner_text()
   assert pg.locator('#ambiguitylab button').count()==0
  check('Real unavailable model removes stale advisory and confirms nothing',fail)
 with server(model):
  def recover():
   analyze(pg,B);assert_field(pg,'Delivery timing')
   assert pg.evaluate("result.extractionMode==='qwen'")
   pg.click('#reset');assert not cards(pg) and pg.evaluate('result===null') and pg.locator('#source mark').count()==0
  check('Real model recovery regenerates advisory and reset clears it',recover)
 check('Zero browser JavaScript errors',lambda: (_ for _ in ()).throw(AssertionError(errors)) if errors else None)
 browser.close()
report['summary']={'passed':sum(x['passed'] for x in report['checks']),'total':len(report['checks']),'apiRequests':len(api),'pageErrors':errors}
(OUT/'results.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
print(json.dumps(report['summary']),flush=True)
