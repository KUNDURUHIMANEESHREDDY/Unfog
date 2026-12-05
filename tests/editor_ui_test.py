from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
html=(root/'index.html').read_text()
for path in ['modules/briefcompiler.js','engine.js','app.js']:
    html=html.replace(f'<script src="{path}"></script>',f'<script>{(root/path).read_text()}</script>')
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    pg=b.new_page(viewport={'width':1440,'height':1000},reduced_motion='reduce');errors=[]
    pg.on('pageerror',lambda e:errors.append(str(e)))
    pg.on('dialog',lambda d:d.accept())
    pg.set_content(html)
    pg.click('#example');pg.click('#analyze');pg.click('[data-stat=confirmed]');assert pg.locator('.record:visible').count()==2
    assert pg.locator('[data-filter=confirmed]').get_attribute('aria-pressed')=='true'
    assert pg.locator('[data-stat=confirmed]').get_attribute('aria-pressed')=='true'
    pg.click('[data-stat=confirmed]');assert pg.locator('.record:visible').count()==12
    pg.click('[data-stat=missing]');assert pg.locator('.record:visible').count()==8
    assert pg.locator('#distribution').get_attribute('aria-label')=='Requirement distribution: 2 confirmed candidates, 2 unclear, 8 missing.'
    assert pg.locator('#readinessRing').evaluate("el=>el.style.getPropertyValue('--readiness')")=='17%'
    pg.click('[data-stat=confirmed]');pg.evaluate('scrollTo(0,0)');pg.screenshot(path=str(root.parent/'unfog-v0.7-desktop.png'))
    pg.click('#tab-brief');generated=pg.locator('#draft').input_value();assert pg.locator('#draftState').inner_text()=='Generated draft'
    pg.click('#previewView');assert pg.locator('#draftPreview h1').inner_text()=='Draft project brief';assert pg.locator('#draftPreview h2').count()>=6
    pg.locator('#draftPreview').scroll_into_view_if_needed();pg.evaluate('scrollTo(0,document.querySelector("#brief").getBoundingClientRect().top+scrollY-45)');pg.screenshot(path=str(root.parent/'unfog-v0.7-document.png'))
    assert pg.locator('[data-format=bold]').is_disabled();pg.click('#editView');assert pg.locator('#draft').input_value()==generated
    pg.fill('#draft','Hello world');pg.locator('#draft').evaluate('el=>el.setSelectionRange(6,11)');pg.click('[data-format=bold]');assert pg.locator('#draft').input_value()=='Hello **world**'
    assert pg.locator('#draftState').inner_text()=='Edited locally';assert pg.locator('#draftMetrics').inner_text()=='2 words · 15 characters'
    pg.locator('#draft').evaluate('el=>el.setSelectionRange(0,5)');pg.click('[data-format=italic]');assert pg.locator('#draft').input_value()=='*Hello* **world**'
    pg.fill('#draft','Section');pg.locator('#draft').evaluate('el=>el.setSelectionRange(0,7)');pg.click('[data-format=heading]');assert pg.locator('#draft').input_value()=='## Section'
    pg.fill('#draft','One\nTwo');pg.locator('#draft').evaluate('el=>el.setSelectionRange(0,7)');pg.click('[data-format=list]');assert pg.locator('#draft').input_value()=='- One\n- Two'
    pg.fill('#draft','Verify');pg.locator('#draft').evaluate('el=>el.setSelectionRange(0,6)');pg.click('[data-format=check]');assert pg.locator('#draft').input_value()=='- [ ] Verify'
    dangerous='# Title\n\n**bold** *italic*\n- [x] Done\n<img src=x onerror=alert(1)>\n<script>window.__injected=true</script>\n[link](javascript:alert(1))';pg.fill('#draft',dangerous);pg.click('#previewView');assert pg.locator('#draftPreview strong').inner_text()=='bold';assert pg.locator('#draftPreview em').inner_text()=='italic';assert '☑ Done' in pg.locator('#draftPreview').inner_text();assert pg.locator('#draftPreview img,#draftPreview script,#draftPreview a').count()==0;assert pg.evaluate('window.__injected===undefined');assert '<img src=x onerror=alert(1)>' in pg.locator('#draftPreview').inner_text()
    pg.click('#editView');assert pg.locator('#draft').input_value()==dangerous
    pg.fill('#draft',generated);pg.click('#previewView');assert pg.locator('#draftState').inner_text()=='Generated draft'
    for w in (320,390,768,1024,1440):
        pg.set_viewport_size({'width':w,'height':844});assert pg.evaluate('document.documentElement.scrollWidth<=innerWidth'),w
    pg.set_viewport_size({'width':390,'height':844});pg.locator('#brief').scroll_into_view_if_needed();pg.screenshot(path=str(root.parent/'unfog-v0.7-mobile-editor.png'))
    assert pg.locator('#brief').evaluate("el=>getComputedStyle(el).animationName")=='none'
    assert not errors,errors;b.close()
print('PASS: interactive metric cards, distribution and readiness values, formatting tools (5), draft state/count, safe preview, edit roundtrip, 5 responsive widths, reduced motion, no JS errors')
