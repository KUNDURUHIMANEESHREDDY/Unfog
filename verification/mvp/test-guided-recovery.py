"""Guided navigation must not bypass review-only or stale-source safeguards."""
import os,sys,json,hashlib,socket,time,subprocess,urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[2];OUT=Path(sys.argv[1]).resolve();OUT.mkdir(parents=True,exist_ok=False)
with urllib.request.urlopen('http://127.0.0.1:11434/api/tags',timeout=5) as r:tags=json.load(r)['models']
missing='qwen-unfog-guided-missing:uninstalled';assert missing not in {x['name'] for x in tags}
with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
origin=f'http://127.0.0.1:{port}'
env={k:v for k,v in os.environ.items() if not k.startswith('UNFOG_EXPERIMENTAL_')};env.update(UNFOG_PORT=str(port),UNFOG_MODEL=missing)
proc=subprocess.Popen(['node','server.js'],cwd=ROOT,env=env,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
report={'checks':[],'base':subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip(),'runtimeSha256':{f:hashlib.sha256((ROOT/f).read_bytes()).hexdigest() for f in ['index.html','app.js','server.js','engine.js','modules/scopeguard-view.js']}}
try:
    for _ in range(100):
        try:
            with urllib.request.urlopen(origin,timeout=1):break
        except OSError:time.sleep(.1)
    else:raise RuntimeError('Server unavailable')
    with sync_playwright() as p:
        edge=Path(os.environ['ProgramFiles(x86)'])/'Microsoft/Edge/Application/msedge.exe'
        b=p.chromium.launch(executable_path=str(edge),headless=True);ctx=b.new_context(viewport={'width':1280,'height':900});pg=ctx.new_page()
        errors=[];pg.on('pageerror',lambda e:errors.append(str(e)));pg.on('dialog',lambda d:d.accept())
        pg.goto(origin);assert pg.locator('#guidedNext').is_disabled()
        pg.select_option('#mode','qwen');pg.fill('#request','Build a repair booking website. Include notifications.')
        with pg.expect_response(lambda r:r.url==origin+'/api/analyze',timeout=110000) as res:pg.click('#analyze')
        assert res.value.status==503
        pg.wait_for_function("!document.getElementById('analyze').disabled && result?.extractionMode==='review-only'")
        assert pg.evaluate('result.confirmed.length===0') and pg.locator('#guidedNext').is_disabled()
        assert pg.locator('#error').is_visible() and 'Verification incomplete' in pg.locator('#guidedHint').inner_text()
        report['checks'].append('real missing-model failure cannot advance or confirm scope')
        pg.select_option('#mode','rules');pg.click('#analyze');assert pg.evaluate("result.extractionMode==='rules'")
        assert pg.locator('#guidedNext').is_enabled();pg.click('#guidedSourceToggle');pg.fill('#request','Build another website.')
        assert pg.locator('#guidedNext').is_disabled();pg.click('#analyze');assert pg.locator('#guidedNext').is_enabled()
        report['checks'].append('explicit offline recovery and stale-source blocking')
        pg.click('#guidedNext');assert pg.locator('body').get_attribute('data-guided-step')=='1'
        pg.click('#newProject');pg.wait_for_function("document.body.dataset.guidedStep==='0'")
        assert pg.locator('#guidedNext').is_disabled() and pg.locator('#request').input_value()==''
        report['checks'].append('new project resets navigation without inheriting decisions')
        pg.click('#guidedAdvanced');assert pg.locator('.landing15').is_visible();assert pg.locator('#projectTabs').is_visible()
        pg.locator('#projectTabs button').first.click();assert pg.locator('#results').is_visible()
        pg.click('#guidedAdvanced');assert pg.locator('body').get_attribute('data-guided-view')=='guided'
        assert pg.locator('#guidedNext').is_enabled();assert not errors,errors
        report['checks'].append('advanced workspace remains available; prior project isolated')
        b.close()
finally:
    proc.terminate()
    try:proc.wait(timeout=5)
    except subprocess.TimeoutExpired:proc.kill();proc.wait()
    (OUT/'report.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf8')
print(json.dumps(report),flush=True)
