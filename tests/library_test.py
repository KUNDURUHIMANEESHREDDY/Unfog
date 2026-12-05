from pathlib import Path
import json, tempfile
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
html=(root/'index.html').read_text()
for f in ['modules/briefcompiler.js','engine.js','app.js']:
    html=html.replace(f'<script src="{f}"></script>',f'<script>{(root/f).read_text()}</script>')
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);ctx=b.new_context(viewport={'width':1440,'height':1000},reduced_motion='reduce',accept_downloads=True);pg=ctx.new_page();errors=[];pg.on('pageerror',lambda e:errors.append(str(e)));pg.on('dialog',lambda d:d.accept());pg.set_default_timeout(5000)
    # Browser origin is provided by Playwright routing; no real external network traffic.
    ctx.route('https://unfog-test.invalid/**',lambda route:route.fulfill(status=200,content_type='text/html',body=html))
    storage='native storage on intercepted HTTPS origin'
    try:
        pg.goto('https://unfog-test.invalid/',timeout=5000); assert pg.evaluate("localStorage.setItem('test','1');localStorage.removeItem('test');true")
    except Exception:
        storage='simulated storage; origin navigation unavailable'
        pg.close();pg=ctx.new_page();pg.on('pageerror',lambda e:errors.append(str(e)));pg.on('dialog',lambda d:d.accept());pg.set_default_timeout(5000)
        pg.set_content(html.replace('<head>',"<head><script>const storageData={};Object.defineProperty(window,'localStorage',{value:{getItem:k=>storageData[k]??null,setItem:(k,v)=>storageData[k]=String(v),removeItem:k=>delete storageData[k],get length(){return Object.keys(storageData).length}}});</script>",1))
    pg.fill('#projectName','Atlas archive');pg.locator('#projectName').press('Tab');pg.click('#example');pg.click('#analyze');pg.click('#tab-brief');baseline=pg.locator('#draft').input_value();pg.fill('#draft',baseline+'\n\n## Historical milestone\nRare archival token.');pg.click('#toggleHistory');pg.click('#saveVersion');pg.fill('#draft',baseline)
    pg.click('#openLibrary');pg.fill('#librarySearch','rare archival token');assert pg.locator('#libraryResults .library-card').count()==1;assert 'Atlas archive' in pg.locator('#libraryResults').inner_text();pg.locator('.library-history button').first.click();assert pg.locator('#historyPanel').is_visible();assert 'Rare archival token' in pg.locator('#versionDiff').inner_text()
    pg.click('#openLibrary');pg.fill('#librarySearch','not present');assert pg.locator('.library-empty').is_visible();pg.fill('#librarySearch','');pg.select_option('#libraryFilter','draft');assert pg.locator('.library-empty').is_visible();pg.select_option('#libraryFilter','all')
    pg.click('[data-library=guide]');assert pg.locator('#libraryGuide .library-card').count()==3;pg.click('#guideTemplates');assert pg.locator('#templateCards .library-card').count()==6;pg.screenshot(path=str(root.parent/'unfog-v0.12-templates.png'));pg.click('[data-template=software]');assert pg.locator('#request').input_value()=='';assert pg.locator('#templateGuide').is_visible();assert pg.locator('#templateGuide button').is_disabled();pg.fill('#request','Build a dashboard for customer bookings.');pg.click('#analyze');pg.locator('#templateGuide button').click();assert '## User roles and permissions' in pg.locator('#draft').input_value();assert 'To be confirmed with client.' in pg.locator('#draft').input_value();assert 'User roles and permissions' not in pg.locator('#source').inner_text();before=pg.locator('#draft').input_value();pg.locator('#templateGuide button').click();assert pg.locator('#draft').input_value()==before
    pg.click('#openLibrary');pg.screenshot(path=str(root.parent/'unfog-v0.12-library.png'));pg.click('[data-library=backups]');pg.screenshot(path=str(root.parent/'unfog-v0.12-backups.png'))
    with tempfile.TemporaryDirectory() as temp:
        with pg.expect_download() as d: pg.click('#exportWorkspace')
        dest=Path(temp)/'workspace.json';d.value.save_as(dest);data=json.loads(dest.read_text());assert len(data['projects'])==2;assert data['projects'][1]['templateId']=='software';assert 'Rare archival token' in data['projects'][0]['versions'][-1]['text'];assert pg.evaluate('localStorage.length')==0
        pg.locator('#workspaceFile').set_input_files(str(dest));pg.wait_for_function("document.getElementById('backupStatus').textContent.includes('Imported 2')");assert pg.locator('.project-tab').count()==4;assert pg.evaluate('localStorage.length')==0
        bad=json.loads(dest.read_text());bad['projects'][0]['result']['confirmed'][0]['evidence']='invented';invalid=Path(temp)/'bad.json';invalid.write_text(json.dumps(bad));pg.locator('#workspaceFile').set_input_files(str(invalid));pg.wait_for_function("document.getElementById('backupStatus').textContent.includes('Import rejected')");assert pg.locator('.project-tab').count()==4
        bad=json.loads(dest.read_text());bad['projects'][0]['result']['readiness']=99;invalid.write_text(json.dumps(bad));pg.locator('#workspaceFile').set_input_files(str(invalid));pg.wait_for_function("document.getElementById('backupStatus').textContent.includes('Inconsistent analysis summary')");assert pg.locator('.project-tab').count()==4
        pg.click('[data-library=projects]');pg.fill('#librarySearch','software');assert pg.locator('#libraryResults .library-card').count()==2;pg.locator('#libraryResults .library-card').filter(has_text='(imported)').locator('button').first.click();assert 'Imported analysis snapshot' in pg.locator('#modeStatus').inner_text();assert pg.locator('#templateGuide').is_visible();assert pg.locator('#draft').input_value()==before
    pg.click('#openLibrary');pg.fill('#librarySearch','');pg.select_option('#libraryFilter','all');
    for w in [320,390,768,1024,1440]:
        pg.set_viewport_size({'width':w,'height':844});assert pg.evaluate('document.documentElement.scrollWidth<=innerWidth'),w;assert pg.evaluate("document.getElementById('libraryDialog').scrollWidth<=document.getElementById('libraryDialog').clientWidth+1"),w
    pg.set_viewport_size({'width':390,'height':844});pg.screenshot(path=str(root.parent/'unfog-v0.12-mobile.png'));pg.click('#closeLibrary');pg.check('#persistWorkspace');pg.wait_for_function("localStorage.getItem('unfog.workspace.v1')!==null")
    if storage.startswith('native'):
        pg.reload();assert pg.locator('.project-tab').count()==4;assert pg.locator('#templateGuide').is_visible();assert pg.locator('#persistWorkspace').is_checked();pg.uncheck('#persistWorkspace');assert pg.evaluate('localStorage.length')==0
    assert not errors,errors;b.close()
print('PASS: search revisions, filters, onboarding, six templates, outline evidence isolation, real JSON download, additive import, malformed evidence/metrics rejection, five responsive widths; '+storage)
