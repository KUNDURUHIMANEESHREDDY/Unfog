"""Real Edge + Unfog HTTP app, guarded local Ollama (no model mocks)."""
import os,sys,json,hashlib,socket,time,subprocess,urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[2]
OUT=Path(sys.argv[1]).resolve();OUT.mkdir(parents=True,exist_ok=False)
TRACE=OUT/'inference.jsonl'
with urllib.request.urlopen('http://127.0.0.1:11434/api/tags',timeout=5) as r:tags=json.load(r)['models']
digest=next(x['digest'] for x in tags if x['name']=='qwen3.5:0.8b')
assert digest=='de63045f29755d4721c09d54c9b45c2dadb644f4fd7d604d4cac90d96049971c'
with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
origin=f'http://127.0.0.1:{port}'
cases=[
 {'id':'withdrawal','lines':['Export monthly audit reports.','Export public audit reports.','Record monthly audit reports.','The board has withdrawn permission to export monthly audit reports.'],'expected':['unclear','confirmed','confirmed','unclear']},
 {'id':'option','lines':['Compare three storage services in a written assessment.','A storage gateway is one possible implementation option.','The proposed storage gateway must display availability.'],'expected':['confirmed','unclear','unclear']},
 {'id':'defect','lines':['Several dashboard forms currently lack complete accessibility markup.','Provide descriptive labels for adding and removing entries in each allowlist.'],'expected':['context','confirmed']},
 {'id':'unrelated','lines':['A catalog portal is one possible technical option.','Store audit records.','The proposed catalog portal must display stock totals.'],'expected':['unclear','confirmed','unclear']}
]
# Explicit retry selection; retain all first-run results separately.
selected=sys.argv[2:]
if selected:
 assert len(set(selected))==len(selected) and all(x in {c['id'] for c in cases} for x in selected)
 cases=[c for c in cases if c['id'] in selected]
report={'base':subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip(),'modelDigest':digest,'method':'Native Edge, actual server, real local model or memory-blocked review-only; authored development scenarios; no model promotion','cases':[],'runtimePromotion':False}
def save():(OUT/'report.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
def trace():return [json.loads(x) for x in TRACE.read_text(encoding='utf-8').splitlines()] if TRACE.exists() else []
proc=subprocess.Popen(['node',str(Path(__file__).with_name('contextual-browser-server.cjs')),str(port),str(TRACE)],cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
 for _ in range(100):
  try:
   with urllib.request.urlopen(origin,timeout=1):break
  except OSError:time.sleep(.1)
 else:raise RuntimeError('Server unavailable')
 with sync_playwright() as p:
  edge=Path(os.environ['ProgramFiles(x86)'])/'Microsoft/Edge/Application/msedge.exe'
  browser=p.chromium.launch(executable_path=str(edge),headless=True)
  for case in cases:
   row={'id':case['id'],'lines':case['lines'],'expected':case['expected'],'passed':False}
   ctx=browser.new_context(viewport={'width':1280,'height':900});pg=ctx.new_page();pg.set_default_timeout(12000)
   errors=[];requests=[];pg.on('pageerror',lambda e:errors.append(str(e)));pg.on('request',lambda q:requests.append(q.url))
   before=len(trace());source='\n'.join(case['lines'])
   try:
    pg.goto(origin);pg.select_option('#mode','qwen');pg.fill('#request',source)
    with pg.expect_response(lambda r:r.url==origin+'/api/analyze',timeout=110000) as response:pg.click('#analyze')
    res=response.value;row['httpStatus']=res.status
    pg.wait_for_function("!document.getElementById('analyze').disabled && !document.getElementById('modeStatus').textContent.startsWith('Running')")
    result=pg.evaluate('result');assert result['source']==source
    row['modeStatus']=pg.locator('#modeStatus').inner_text()
    row['inference']=trace()[before:]
    if res.status==200:
     data=res.json();assert data['model']=='qwen3.5:0.8b' and data['result']['source']==source
     row['classification']=data.get('classification');row['elapsedMs']=data['elapsedMs']
     assert result['extractionMode']=='qwen'
     assert result['records']==data['result']['records']
     actual=[]
     for line in case['lines']:
      a=source.index(line);b=a+len(line)
      hits=[r for r in result['records'] if r.get('span') and r['span'][0]<b and a<r['span'][1]]
      actual.append('confirmed' if any(r['status']=='confirmed' for r in hits) else 'unclear' if any(r['status']=='unclear' for r in hits) else 'context')
     for r in result['records']:
      if r.get('span'):assert source[r['span'][0]:r['span'][1]]==r['evidence']
     row['actual']=actual
     row['semanticPassed']=actual==case['expected']
     row['liveInference']=any(x['status']=='response' and x['httpStatus']==200 for x in row['inference'])
     pg.click('#tab-scopeguard');assert 'Automated approval locked' in pg.locator('#sg-lock').inner_text()
     with pg.expect_response(lambda r:r.url==origin+'/api/scopeguard',timeout=20000) as risk:pg.click('#sg-assess')
     assert risk.value.status==200
     advisory=risk.value.json();assert advisory['approvalAutomation']=='locked' and advisory['status']=='advisory'
     pg.wait_for_selector('#sg-summary');row['scopeguardLocked']=True
     row['passed']=row['semanticPassed']
    else:
     assert res.status==503
     assert result['extractionMode']=='review-only' and not result['confirmed']
     assert 'review only' in row['modeStatus'].lower()
     row['safeFallback']=True;row['liveInference']=False
    assert not errors,errors
    assert all(u.startswith(origin+'/') for u in requests)
    pg.screenshot(path=str(OUT/(case['id']+'.png')))
   except Exception as e:row['error']=str(e);row['passed']=False
   finally:
    row['pageErrors']=errors;row['inference']=trace()[before:];report['cases'].append(row);save();print(json.dumps(row),flush=True);ctx.close()
  browser.close()
finally:
 proc.terminate()
 try:proc.wait(timeout=5)
 except subprocess.TimeoutExpired:proc.kill();proc.wait()
report['summary']={'total':len(cases),'semanticPassed':sum(r['passed'] for r in report['cases']),'livePassed':sum(r['passed'] and r.get('liveInference',False) for r in report['cases']),'safeFallbacks':sum(r.get('safeFallback',False) for r in report['cases']),'errors':sum('error' in r for r in report['cases']),'inferenceRequests':sum(x['status']=='response' for x in trace()),'blockedRequests':sum(x['status']=='blocked' for x in trace())}
save();print(json.dumps(report['summary']),flush=True)
sys.exit(0 if report['summary']['semanticPassed']==len(cases) and report['summary']['errors']==0 else 1)
