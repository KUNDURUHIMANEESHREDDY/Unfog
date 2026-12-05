from pathlib import Path
import subprocess, time, os, urllib.request
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
html=(root/'index.html').read_text()
for f in ['modules/briefcompiler.js','engine.js','app.js']:
    html=html.replace(f'<script src="{f}"></script>',f'<script>{(root/f).read_text()}</script>')
with sync_playwright() as p:
        b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);ctx=b.new_context(viewport={'width':1440,'height':1000},reduced_motion='reduce');pg=ctx.new_page();errors=[];pg.on('pageerror',lambda e:errors.append(str(e)));pg.on('dialog',lambda d:d.accept());pg.set_default_timeout(5000)
        import json
        def load(data=None):
            if data is None: data={}
            shim="<script>const storageData="+json.dumps(data).replace("<","\\u003c")+";Object.defineProperty(window,'localStorage',{configurable:true,value:{get length(){return Object.keys(storageData).length},getItem(k){return Object.hasOwn(storageData,k)?storageData[k]:null},setItem(k,v){storageData[k]=String(v)},removeItem(k){delete storageData[k]}}});</script>"
            pg.set_content(html.replace("<head>","<head>"+shim,1))
        def reload_workspace():
            data=pg.evaluate('({...storageData})');new=ctx.new_page();new.on('pageerror',lambda e:errors.append(str(e)));new.on('dialog',lambda d:d.accept());new.set_default_timeout(5000);pg.close();return new,data
        load()
        assert pg.evaluate('localStorage.length')==0
        pg.fill('#projectName','Atlas studio');pg.locator('#projectName').press('Tab');pg.click('#example');pg.click('#analyze');pg.click('#tab-brief');baseline=pg.locator('#draft').input_value();pg.click('#toggleHistory');assert pg.locator('.timeline-item').count()==1
        # Change text, compare word-level changes and literal HTML, save a second version.
        edited=baseline.replace('Draft project brief','Atlas project brief')+'\n\n## Review\nKeep <img src=x onerror=alert(1)> literal.'
        pg.fill('#draft',edited);assert pg.locator('#versionDiff ins').count()>0 and pg.locator('#versionDiff del').count()>0;assert pg.locator('#versionDiff img').count()==0;assert '<img src=x' in pg.locator('#versionDiff').inner_text();pg.click('#saveVersion');assert pg.locator('.timeline-item').count()==2
        pg.locator('.timeline-item').first.click();pg.select_option('#compareTarget',index=2);assert pg.locator('#versionDiff ins').count()>0;pg.locator('#historyPanel').scroll_into_view_if_needed();pg.screenshot(path=str(root.parent/'unfog-v0.11-timeline.png'))
        pg.click('#restoreVersion');assert pg.locator('#draft').input_value()==baseline;pg.locator('.timeline-item').last.click();pg.click('#restoreVersion');assert pg.locator('#draft').input_value()==edited
        # Per-project notes, checklist and canvas.
        pg.click('#toggleDocReview');row=pg.locator('.revision-card').filter(has_text='Review').last;row.locator('summary').click();row.locator('input[type=text]').fill('Atlas note');row.locator('input[type=checkbox]').check();pg.click('#tab-map');pg.click('#autoLayout');pg.click('#snapGrid');coords=pg.locator('.graph-node').evaluate_all('ns=>ns.map(n=>[n.dataset.mapField,n.style.left,n.style.top])');pg.click('#tab-brief')
        pg.click('#newProject');pg.fill('#projectName','Harbor project');pg.locator('#projectName').press('Tab');assert pg.locator('#request').input_value()=='' and pg.locator('#results').is_hidden();pg.fill('#request','Build a booking tool for community rehearsal spaces.');pg.click('#analyze');pg.click('#tab-brief');harbor=pg.locator('#draft').input_value();assert harbor!=edited;pg.click('#toggleHistory');assert pg.locator('.timeline-item').count()==1
        pg.locator('.project-tab').filter(has_text='Atlas studio').click();assert pg.locator('#draft').input_value()==edited;assert pg.locator('#docReview').is_visible();assert pg.locator('.revision-card input[type=text]').evaluate_all('ns=>ns.map(n=>n.value)').count('Atlas note')==1;pg.click('#tab-map');assert pg.locator('.graph-node').evaluate_all('ns=>ns.map(n=>[n.dataset.mapField,n.style.left,n.style.top])')==coords;assert pg.locator('#snapGrid').get_attribute('aria-pressed')=='true';assert pg.evaluate('localStorage.length')==0
        pg.click('#tab-brief');pg.click('#toggleHistory');pg.locator('.timeline-item').first.click();pg.locator('#historyPanel').scroll_into_view_if_needed();pg.screenshot(path=str(root.parent/'unfog-v0.11-timeline.png'))
        pg.check('#persistWorkspace');pg.wait_for_function("localStorage.getItem('unfog.workspace.v1')!==null");pg,data=reload_workspace();load(data);assert pg.locator('#persistWorkspace').is_checked();assert pg.locator('.project-tab').count()==2;assert pg.locator('#draft').input_value()==edited;assert pg.locator('#docReview').is_visible();pg.locator('.project-tab').filter(has_text='Harbor project').click();assert pg.locator('#draft').input_value()==harbor;pg.locator('.project-tab').filter(has_text='Atlas studio').click();pg.click('#tab-brief');pg.click('#toggleHistory');assert pg.locator('.timeline-item').count()>=2;pg.locator('.timeline-item').first.click()
        for w in [320,390,768,1024,1440]:
            pg.set_viewport_size({'width':w,'height':844});assert pg.evaluate('document.documentElement.scrollWidth<=innerWidth'),w
        pg.set_viewport_size({'width':1440,'height':1000});pg.evaluate('window.scrollTo(0,0)');pg.screenshot(path=str(root.parent/'unfog-v0.11-workspace.png'))
        pg.set_viewport_size({'width':390,'height':844});pg.locator('#historyPanel').scroll_into_view_if_needed();pg.screenshot(path=str(root.parent/'unfog-v0.11-mobile.png'))
        pg.uncheck('#persistWorkspace');assert pg.evaluate('localStorage.length')==0;assert pg.locator('.project-tab').count()==2;pg,data=reload_workspace();load(data);assert pg.locator('.project-tab').count()==1;assert pg.locator('#request').input_value()=='';assert pg.evaluate('localStorage.length')==0
        # Reject corrupt persisted workspace rather than displaying forged/malformed objects.
        pg.evaluate("localStorage.setItem('unfog.workspace.consent.v1','yes');localStorage.setItem('unfog.workspace.v1','{bad')");pg,data=reload_workspace();load(data);assert not pg.locator('#persistWorkspace').is_checked();assert 'could not be loaded' in pg.locator('#storageStatus').inner_text();assert not errors,errors
        b.close()
print('PASS: project isolation, inline diff safety, checkpoint comparison and restore, note/layout restoration, storage opt-in, reload recovery, opt-out deletion, corrupt-storage rejection, responsive widths')
