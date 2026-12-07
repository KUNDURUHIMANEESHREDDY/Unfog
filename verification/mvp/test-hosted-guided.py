"""Hosted guided edition: exercise real browser UI, never send brief to server."""
import sys,os,json,hashlib,urllib.request,time
from pathlib import Path
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from functools import partial
from threading import Thread
from playwright.sync_api import sync_playwright
OUT=Path(sys.argv[1]);OUT.mkdir(parents=True,exist_ok=False)
SITE=sys.argv[2];server=None
if SITE.startswith('https://'):origin=SITE.rstrip('/')
else:
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(Path(SITE).resolve())))
    Thread(target=server.serve_forever,daemon=True).start();origin=f'http://127.0.0.1:{server.server_port}'
report={'origin':origin,'checks':[],'edition':'hosted-rules-only'}
def save(): (OUT/'report.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf8')
def checked(name,details=None):
    report['checks'].append({'module':name,'details':details});save();print(name,details,flush=True)
source='Build a craft store website. Include search. Make it modern.'
answer='The budget is INR 18000.'
combined=source+'\n\nClient clarification:\n'+answer
revision=combined+'\nInclude online payments.'
try:
    with urllib.request.urlopen(origin+'/release.json',timeout=45) as f:manifest=json.load(f)
    assert manifest['edition']=='hosted-rules-only' and len(manifest['files'])==9
    for name,digest in manifest['files'].items():
        with urllib.request.urlopen(origin+'/'+name,timeout=30) as f:assert hashlib.sha256(f.read()).hexdigest()==digest,name
    report['manifest']=manifest
    with sync_playwright() as p:
        edge=Path(os.environ['ProgramFiles(x86)'])/'Microsoft/Edge/Application/msedge.exe'
        b=p.chromium.launch(executable_path=str(edge),headless=True)
        ctx=b.new_context(viewport={'width':1440,'height':1000},accept_downloads=True)
        pg=ctx.new_page();pg.set_default_timeout(12000)
        errors=[];requests=[];pg.on('pageerror',lambda e:errors.append(str(e)));pg.on('request',lambda q:requests.append({'url':q.url,'method':q.method}));pg.on('dialog',lambda d:d.accept())
        pg.add_init_script("window.__violations=[];document.addEventListener('securitypolicyviolation',e=>window.__violations.push(e.violatedDirective));")
        r=pg.goto(origin);assert r.status==200
        assert pg.locator('#publicDemoNotice').is_visible() and pg.locator('#mode option').count()==1
        assert pg.locator('#guidedTitle').is_visible()
        def stage(i):
            assert pg.locator('body').get_attribute('data-guided-step')==str(i)
            assert pg.locator('#guidedSteps li[aria-current=step]').count()==1
            assert pg.evaluate('document.documentElement.scrollWidth<=innerWidth')
        def result(src):
            r=pg.evaluate('result');assert r['source']==src and r['extractionMode']=='rules'
            for x in r['records']:
                if x.get('span'):assert src[x['span'][0]:x['span'][1]]==x['evidence']
            return r
        def evidence(r,word):return any(word.lower() in x['evidence'].lower() for x in r['confirmed'])
        stage(0);pg.fill('#request',source);pg.click('#analyze');r=result(source)
        assert evidence(r,'website') and evidence(r,'search') and not evidence(r,'modern')
        assert pg.locator('#guidedNext').is_enabled()
        checked('BriefCompiler',{'confirmed':len(r['confirmed']),'unclear':len(r['unclear']),'missing':len(r['missing'])})
        pg.click('#guidedNext');stage(1)
        card=pg.locator('[data-ct-field="Budget"][data-ct-origin="missing"]')
        assert card.count()==1 and card.is_visible()
        assert card.locator('[data-ct-alternative]').count()==2
        before=pg.evaluate('JSON.stringify(result)')
        card.get_by_role('button',name='Enter client answer').click()
        assert pg.evaluate('JSON.stringify(result)')==before
        pg.fill('#answer',answer);pg.click('#revalidate');r=result(combined)
        assert evidence(r,'INR 18000')
        stage(1);checked('ClientTwin',{'clarified':True})
        pg.click('#guidedNext');stage(2)
        card=pg.locator('[data-al-kind="vague-expectation"][data-al-field="Design expectations"]')
        assert card.count()==1 and card.is_visible()
        card.get_by_role('button',name='View source 1',exact=True).click()
        assert 'modern' in pg.locator('#source mark').inner_text().lower()
        checked('AmbiguityLab',{'sourceHighlight':True})
        pg.click('#guidedNext');stage(3);assert pg.locator('#sd-save').is_disabled()
        candidates=pg.locator('[data-sd-candidate] input');n=candidates.count();assert n>=3
        for c in candidates.all():c.check()
        pg.fill('#sd-reviewer','synthetic-hosted-test-reviewer');pg.check('#sd-attest');pg.click('#sd-save')
        pg.locator('#sd-baseline').wait_for(state='visible')
        for _ in range(100):
            if 'Revision 1' in pg.locator('#sd-baseline').inner_text():break
            time.sleep(.05)
        assert 'Revision 1' in pg.locator('#sd-baseline').inner_text()
        pg.fill('#request',revision);assert pg.locator('#guidedNext').is_disabled()
        pg.click('#analyze');r=result(revision);assert evidence(r,'payments')
        stage(3);pg.check('#sd-complete');pg.click('#sd-compare');pg.wait_for_selector('[data-sd-comparison="complete"]')
        assert pg.locator('[data-sd-change="additions"]').count()>=1
        assert 'payments' in pg.locator('[data-sd-change="additions"]').first.inner_text().lower()
        checked('ScopeDNA',{'baselineCandidates':n,'additions':pg.locator('[data-sd-change="additions"]').count()})
        pg.click('#guidedNext');stage(4);assert 'Automated approval locked' in pg.locator('#sg-lock').inner_text()
        pg.click('#sg-assess');pg.wait_for_selector('#sg-summary')
        assert pg.locator('[data-sg-kind="scope-expansion"]').count()>=1
        pg.wait_for_selector('#guidedReviewExport:enabled')
        with pg.expect_download() as dl:pg.click('#guidedReviewExport')
        exported=json.loads(Path(dl.value.path()).read_text(encoding='utf8'))
        assert exported['status']=='advisory' and exported['approvalAutomation']=='locked' and exported['humanReviewRequired']
        assert exported['source']==revision and exported['assessment']['approvalAutomation']=='locked'
        assert any(x['kind']=='scope-expansion' for x in exported['assessment']['risks'])
        with pg.expect_download() as dl:pg.click('#guidedExport')
        assert revision in Path(dl.value.path()).read_text(encoding='utf8')
        checked('ScopeGuard',{'risks':len(exported['assessment']['risks']),'approvalAutomation':'locked','exports':2})
        pg.screenshot(path=str(OUT/'review.png'),full_page=True)
        pg.set_viewport_size({'width':390,'height':844});stage(4)
        assert not errors,errors
        assert not pg.evaluate('window.__violations')
        assert all(x['method']=='GET' and x['url'].startswith(origin+'/') for x in requests),requests
        report.update(pageErrors=errors,requests=requests,networkPosts=0,mobile=True,approvalAutomation='locked',passed=5)
        save();b.close()
finally:
    if server:server.shutdown();server.server_close()
print('HOSTED_FIVE_MODULE_PASS=1',flush=True)
