"""Five frozen ScopeDNA revision pairs through native Edge and real Qwen."""
import sys,os,json,time,hashlib,socket,subprocess,urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[2]
OUT=Path(sys.argv[1]).resolve();OUT.mkdir(parents=True,exist_ok=False)
raw=Path(__file__).with_name('fixtures.json').read_bytes()
assert hashlib.sha256(raw).hexdigest()=='cedef2d3d42e6349c299921ec44ab55e3055927c13965da90c9e2aa1a596fca8'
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
   row={'id':f['id'],'passed':False};ctx=browser.new_context(viewport={'width':1440,'height':1000});pg=ctx.new_page();pg.set_default_timeout(7000)
   errors=[];reqs=[];pg.on('pageerror',lambda e:errors.append(str(e)));pg.on('request',lambda q:reqs.append(q.url));pg.on('dialog',lambda d:d.accept())
   try:
    pg.goto(origin);row['beforeMs']=analyze(pg,f['before']);pg.click('#tab-scopedna')
    assert pg.locator('#scopedna').is_visible()
    assert pg.locator('#sd-save').is_disabled()
    for field,evidence in f['review']:
     item=pg.locator('[data-sd-candidate]').filter(has_text=evidence).filter(has_text=field)
     assert item.count()==1
     item.locator('input[type=checkbox]').check()
    pg.fill('#sd-reviewer','synthetic-test-reviewer');pg.check('#sd-attest')
    pg.click('#sd-save');pg.wait_for_selector('[data-sd-baseline-id]')
    before=pg.locator('[data-sd-baseline-id]').all_text_contents()
    assert len(before)==len(f['review'])
    assert 'Revision 1' in pg.locator('#sd-baseline').inner_text()
    row['afterMs']=analyze(pg,f['after']);pg.click('#tab-scopedna')
    snapshot=pg.evaluate('JSON.stringify(result)');draft=pg.locator('#draft').input_value()
    assert pg.locator('[data-sd-baseline-id]').all_text_contents()==before
    assert not pg.locator('#sd-complete').is_checked()
    pg.click('#sd-compare');pg.wait_for_selector('[data-sd-comparison]')
    assert pg.locator('[data-sd-change="removals"]').count()==0
    pg.check('#sd-complete');pg.click('#sd-compare')
    pg.wait_for_selector('[data-sd-comparison="complete"]')
    counts={k:pg.locator('[data-sd-change="'+k+'"]').count() for k in ['unchanged','additions','removals','modifications','unresolved','dependencies']}
    assert counts==f['expected'],(counts,f['expected'])
    row['counts']=counts
    for x in pg.locator('[data-sd-change="unchanged"]').all():
     assert x.get_attribute('data-sd-id') in pg.locator('[data-sd-baseline-id]').evaluate_all("(els)=>els.map(e=>e.dataset.sdBaselineId)")
    if f.get('addition'):assert f['addition'] in pg.locator('[data-sd-change="additions"]').inner_text()
    if f.get('removal'):assert f['removal'] in pg.locator('[data-sd-change="removals"]').inner_text()
    if f.get('modification'):assert f['modification'] in pg.locator('[data-sd-change="modifications"]').inner_text()
    if f.get('dependency'):
     edge=pg.locator('[data-sd-change="dependencies"]')
     assert all(x in edge.inner_text() for x in f['dependency'])
     edge.get_by_role('button',name='View revised source').click()
     assert pg.locator('#source mark').inner_text()=='checkout depends on login.'
    assert pg.evaluate('JSON.stringify(result)')==snapshot and pg.locator('#draft').input_value()==draft
    assert 'Revision 1' in pg.locator('#sd-baseline').inner_text()
    if f['id']=='SD04':
     for item in pg.locator('[data-sd-candidate] input[type=checkbox]').all():item.check()
     pg.fill('#sd-reviewer','synthetic-test-reviewer');pg.check('#sd-attest');pg.click('#sd-save')
     pg.wait_for_function("document.getElementById('sd-baseline').textContent.includes('Revision 2')")
     assert pg.locator('[data-sd-baseline-id]').count()==len(before)
     row['explicitAdvance']=True
    assert sum(x.endswith('/api/analyze') for x in reqs)==2
    pg.set_viewport_size({'width':390,'height':844});assert pg.evaluate('document.documentElement.scrollWidth<=innerWidth')
    assert not errors,errors
    assert all(u.startswith(origin+'/') for u in reqs)
    row['passed']=True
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
