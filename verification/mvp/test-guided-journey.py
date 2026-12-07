"""Sequential five-module MVP in native Edge; actual navigation and real guarded Ollama."""
import os,sys,json,hashlib,socket,time,subprocess,urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[2]
OUT=Path(sys.argv[1]).resolve();OUT.mkdir(parents=True,exist_ok=False)
TRACE=OUT/'inference.jsonl'
source='Build a craft store website. Include search. Make it modern.'
answer='The budget is INR 18000.'
combined=source+'\n\nClient clarification:\n'+answer
revision=combined+'\nInclude online payments.'
with urllib.request.urlopen('http://127.0.0.1:11434/api/tags',timeout=5) as r:tags=json.load(r)['models']
digest=next(x['digest'] for x in tags if x['name']=='qwen3.5:0.8b')
assert digest=='de63045f29755d4721c09d54c9b45c2dadb644f4fd7d604d4cac90d96049971c'
with socket.socket() as s:s.bind(('127.0.0.1',0));port=s.getsockname()[1]
origin=f'http://127.0.0.1:{port}'
report={'base':subprocess.check_output(['git','rev-parse','HEAD'],cwd=ROOT,text=True).strip(),'modelDigest':digest,'scope':'Reference-matched single-card guided journey; simulated explicit reviewer selections; real Edge/Node/Ollama with existing test guard','source':source,'clarification':answer,'revision':revision,'checks':[],'analyses':[],'runtimePromotion':False,'runtimeSha256':{f:hashlib.sha256((ROOT/f).read_bytes()).hexdigest() for f in ['index.html','app.js','server.js','engine.js','modules/scopeguard-view.js']}}
def save():(OUT/'report.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf8')
def check(name,fn):
    try:
        data=fn();report['checks'].append({'module':name,'passed':True,'details':data})
        pg.evaluate('window.scrollTo(0,0)');pg.screenshot(path=str(OUT/(name+'.png')),full_page=True)
    except Exception as e:
        if not report['checks'] or report['checks'][-1]['module']!=name:report['checks'].append({'module':name,'passed':False,'error':str(e)})
        else:report['checks'][-1].update(passed=False,error=str(e))
        raise
    finally:save();print(json.dumps(report['checks'][-1]),flush=True)
def analyze(src,action):
    with pg.expect_response(lambda r:r.url==origin+'/api/analyze',timeout=110000) as resp:action()
    assert resp.value.status==200,resp.value.status
    data=resp.value.json()
    pg.wait_for_function("!document.getElementById('analyze').disabled && !document.getElementById('modeStatus').textContent.startsWith('Running')")
    result=pg.evaluate('result')
    assert data['model']=='qwen3.5:0.8b' and result['source']==src and result['extractionMode']=='qwen'
    assert result['records']==data['result']['records']
    for r in result['records']:
        if r.get('span'):assert src[r['span'][0]:r['span'][1]]==r['evidence']
    report['analyses'].append({'source':src,'elapsedMs':data['elapsedMs'],'classification':data['classification'],'confirmed':result['confirmed'],'unclear':result['unclear'],'missing':result['missing']});save()
    return result
def confirmed(r,field,phrase):return any(x['field']==field and phrase in x['evidence'] for x in r['confirmed'])
proc=subprocess.Popen(['node',str(ROOT/'verification/scopeguard/contextual-browser-server.cjs'),str(port),str(TRACE)],cwd=ROOT,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
try:
    for _ in range(100):
        try:
            with urllib.request.urlopen(origin,timeout=1):break
        except OSError:time.sleep(.1)
    else:raise RuntimeError('Server unavailable')
    with sync_playwright() as p:
        edge=Path(os.environ['ProgramFiles(x86)'])/'Microsoft/Edge/Application/msedge.exe'
        browser=p.chromium.launch(executable_path=str(edge),headless=True)
        ctx=browser.new_context(viewport={'width':1440,'height':1000},permissions=['clipboard-read','clipboard-write'],accept_downloads=True)
        pg=ctx.new_page();pg.set_default_timeout(10000)
        errors=[];requests=[];pg.on('pageerror',lambda e:errors.append(str(e)));pg.on('request',lambda q:requests.append(q.url));pg.on('dialog',lambda d:d.accept())
        pg.goto(origin)
        def stage(index):
            assert pg.locator('body').get_attribute('data-guided-view')=='guided'
            assert pg.locator('body').get_attribute('data-guided-step')==str(index)
            assert pg.locator('#guidedSteps li[aria-current=step]').count()==1
            assert pg.locator('#guidedSteps li[aria-current=step] .guided-number').inner_text()==str(index+1)
            assert not pg.locator('.review-panel .tabs').is_visible()
            assert pg.locator('#guidedTitle').is_visible()
            assert pg.evaluate('document.documentElement.scrollWidth<=innerWidth')
        stage(0);assert pg.locator('#guidedNext').is_disabled()
        assert pg.locator('#guidedIntro').is_visible() and pg.locator('#guidedPrimarySlot #analyze').is_visible()
        assert pg.locator('#guidedWork').evaluate('(e)=>getComputedStyle(e).display')=='block'
        pg.click('#guidedAdvanced');assert pg.locator('body').get_attribute('data-guided-view')=='advanced'
        pg.click('#guidedAdvanced');stage(0)
        pg.set_viewport_size({'width':390,'height':844});stage(0)
        pg.screenshot(path=str(OUT/'Mobile-start.png'),full_page=True)
        pg.set_viewport_size({'width':1440,'height':1000})
        pg.click('#quickTheme');assert pg.locator('html').get_attribute('data-theme')=='dark';stage(0)
        pg.screenshot(path=str(OUT/'Dark-start.png'),full_page=True)
        pg.click('#quickTheme');stage(0)
        pg.screenshot(path=str(OUT/'Start.png'),full_page=True)
        def compiler():
            pg.select_option('#mode','qwen');pg.fill('#request',source)
            r=analyze(source,lambda:pg.click('#analyze'))
            assert confirmed(r,'Deliverable','craft store website') and confirmed(r,'Features','Include search')
            assert not any('modern' in x['evidence'] for x in r['confirmed'])
            stage(0);assert pg.locator('#guidedNext').is_enabled()
            assert not pg.locator('.input-panel').is_visible() and not pg.locator('#guidedIntro').is_visible()
            assert pg.locator('#evidence').is_visible()
            return {'confirmed':len(r['confirmed']),'unclear':len(r['unclear']),'missing':len(r['missing']),'navigationReady':True}
        def twin():
            pg.click('#guidedNext');stage(1);card=pg.locator('[data-ct-field="Budget"][data-ct-origin="missing"]')
            assert card.count()==1 and card.is_visible()
            before=pg.evaluate('JSON.stringify(result)')
            assert card.locator('[data-ct-alternative]').count()==2 and all('Hypothetical' in x.inner_text() for x in card.locator('[data-ct-alternative]').all())
            card.get_by_role('button',name='Enter client answer').click()
            assert pg.evaluate('JSON.stringify(result)')==before and pg.locator('#answer').input_value()==''
            pg.fill('#answer',answer);r=analyze(combined,lambda:pg.click('#revalidate'))
            assert confirmed(r,'Budget','INR 18000')
            stage(1);assert pg.locator('[data-ct-field="Budget"][data-ct-origin="missing"]').count()==0
            return {'hypotheticalOptions':2,'budgetClarified':True,'sourcePreserved':True}
        def ambiguity():
            before=pg.evaluate('JSON.stringify(result)');pg.click('#guidedNext');stage(2)
            card=pg.locator('[data-al-kind="vague-expectation"][data-al-field="Design expectations"]')
            assert card.count()==1 and card.is_visible()
            evidence=card.locator('[data-al-evidence]').all_text_contents();assert evidence and all(x in combined for x in evidence)
            card.get_by_role('button',name='View source 1',exact=True).click()
            assert pg.locator('#source mark').all_text_contents()==[evidence[0]]
            assert pg.evaluate('JSON.stringify(result)')==before
            return {'kind':'vague-expectation','evidence':evidence,'exactHighlight':True}
        def dna():
            pg.click('#guidedNext');stage(3);assert pg.locator('#sd-save').is_disabled()
            candidates=pg.locator('[data-sd-candidate] input');assert candidates.count()==3
            for x in candidates.all():x.check()
            pg.fill('#sd-reviewer','synthetic-mvp-test-reviewer');pg.check('#sd-attest');pg.click('#sd-save')
            pg.wait_for_function("document.getElementById('sd-baseline').textContent.includes('Revision 1')")
            before=pg.locator('[data-sd-baseline-id]').all_text_contents();assert len(before)==3
            pg.fill('#request',revision);assert pg.locator('#guidedNext').is_disabled();r=analyze(revision,lambda:pg.click('#analyze'));assert confirmed(r,'Features','Include online payments')
            stage(3);assert pg.locator('[data-sd-baseline-id]').all_text_contents()==before
            pg.check('#sd-complete');pg.click('#sd-compare');pg.wait_for_selector('[data-sd-comparison="complete"]')
            adds=pg.locator('[data-sd-change="additions"]');assert adds.count()==1 and 'Include online payments.' in adds.inner_text()
            assert pg.locator('[data-sd-change="unchanged"]').count()==3
            assert pg.locator('[data-sd-change="removals"]').count()==0
            return {'reviewedBaseline':len(before),'unchanged':3,'additions':1,'removals':0}
        def guard():
            pg.click('#guidedNext');stage(4);assert 'Automated approval locked' in pg.locator('#sg-lock').inner_text()
            with pg.expect_response(lambda r:r.url==origin+'/api/scopeguard') as res:pg.click('#sg-assess')
            assert res.value.status==200
            data=res.value.json();assert data['approvalAutomation']=='locked' and data['status']=='advisory'
            pg.wait_for_selector('#sg-summary')
            kinds={r['kind'] for r in data['risks']};assert 'scope-expansion' in kinds and 'open-decision' in kinds
            assert pg.locator('[data-sg-kind]').count()==len(data['risks'])
            assert 'Include online payments.' in pg.locator('[data-sg-kind="scope-expansion"]').inner_text()
            assert pg.locator('#sg-findings .stats .stat span').all_text_contents()==['Stated candidates','Open decisions','Expansion findings']
            assert all(x.is_visible() for x in pg.locator('#sg-findings .stats .stat span').all())
            risk=pg.locator('[data-sg-kind="scope-expansion"]')
            risk.locator('summary').click()
            assert risk.locator('[data-sg-evidence="current"]').first.is_visible()
            risk.get_by_role('button',name='View current source',exact=True).first.click()
            assert pg.locator('#source mark').inner_text()=='Include online payments.'
            pg.click('#guidedSourceToggle')
            risk.locator('summary').click()

            draft=pg.locator('#draft').input_value();assert revision in draft
            with pg.expect_download() as dl:pg.click('#guidedReviewExport')
            exported=json.loads(Path(dl.value.path()).read_text(encoding='utf8'))
            assert exported['status']=='advisory' and exported['approvalAutomation']=='locked' and exported['humanReviewRequired']
            assert exported['source']==revision and exported['draft']==draft and exported['assessment']==data

            with pg.expect_download() as dl:pg.click('#guidedExport')
            assert Path(dl.value.path()).read_text(encoding='utf8').replace('\r\n','\n')==draft.replace('\r\n','\n')
            pg.set_viewport_size({'width':390,'height':844});stage(4)
            pg.screenshot(path=str(OUT/'Mobile-review.png'),full_page=True)
            pg.set_viewport_size({'width':1440,'height':1000})
            pg.click('#guidedBack');stage(3);pg.click('#guidedNext');stage(4)
            assert pg.locator('#guidedReviewExport').is_disabled()
            pg.click('#guidedAdvanced');assert pg.locator('.review-panel .tabs').is_visible()
            pg.click('#guidedAdvanced');stage(4)
            assert pg.locator('#sg-export').count()==0
            with pg.expect_response(lambda r:r.url==origin+'/api/scopeguard') as res:pg.click('#sg-assess')
            assert res.value.status==200
            pg.wait_for_selector('#guidedReviewExport:enabled')

            assert not errors,errors
            assert all(u.startswith(origin+'/') for u in requests)
            return {'riskKinds':sorted(kinds),'riskCount':len(data['risks']),'approvalAutomation':data['approvalAutomation'],'exportExact':True,'advisoryExportExact':True,'backForward':True,'mobile':True,'advanced':True}
        try:
            for name,fn in [('BriefCompiler',compiler),('ClientTwin',twin),('AmbiguityLab',ambiguity),('ScopeDNA',dna),('ScopeGuard',guard)]:check(name,fn)
        finally:
            report['pageErrors']=errors;report['externalRequests']=sum(not u.startswith(origin+'/') for u in requests)
            report['inference']= [json.loads(s) for s in TRACE.read_text().splitlines()] if TRACE.exists() else []
            report['summary']={'passed':sum(c['passed'] for c in report['checks']),'total':5,'liveRequests':sum(t['status']=='response' and t['httpStatus']==200 for t in report['inference']),'blockedRequests':sum(t['status']=='blocked' for t in report['inference'])}
            save();browser.close()
finally:
    proc.terminate()
    try:proc.wait(timeout=5)
    except subprocess.TimeoutExpired:proc.kill();proc.wait()
print(json.dumps(report['summary']),flush=True)
sys.exit(0 if report['summary']['passed']==5 and report['summary']['liveRequests']>0 and not report['pageErrors'] and report['externalRequests']==0 else 1)
