from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
html=(root/'index.html').read_text()
for path in ['modules/briefcompiler.js','engine.js','app.js']:
    html=html.replace(f'<script src="{path}"></script>',f'<script>{(root/path).read_text()}</script>')
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);pg=b.new_page(viewport={'width':1440,'height':1000},reduced_motion='reduce');errors=[]
    pg.on('pageerror',lambda e:errors.append(str(e)));pg.on('dialog',lambda d:d.accept());pg.set_content(html)
    pg.click('#example');pg.click('#analyze');pg.click('#tab-map')
    assert pg.locator('#mapCount').inner_text().startswith('12 records')
    assert 'not verified dependencies' in pg.locator('#relationshipMap').inner_text()
    pg.click('[data-map-field="Deliverable"]');assert pg.locator('#mapInspector h3').inner_text()=='Deliverable'
    pg.click('#mapInspector button');assert pg.locator('#source mark').inner_text()=='e-commerce website'
    pg.click('[data-map-filter=open]');assert pg.locator('#mapCount').inner_text().startswith('10 records')
    assert pg.locator('#mapInspector .confirmed').count()==0
    pg.click('[data-map-filter=confirmed]');assert pg.locator('#mapCount').inner_text().startswith('2 records')
    pg.click('[data-map-filter=all]');pg.click('[data-map-field="Payment provider"]');assert 'To be confirmed' in pg.locator('#mapInspector').inner_text()
    assert pg.locator('#mapInspector button').count()==0
    pg.evaluate('scrollTo(0,document.querySelector("#relationshipMap").getBoundingClientRect().top+scrollY-65)');pg.screenshot(path=str(root.parent/'unfog-v0.7-map.png'))
    pg.click('#tab-brief');original=pg.locator('#draft').input_value();pg.click('#focusEditor');assert pg.locator('#focusDialog').evaluate('el=>el.open');assert pg.locator('#focusContent #draft').input_value()==original
    assert pg.evaluate('document.activeElement.id')=='draft';assert pg.locator('#draft').count()==1
    edited=original+'\n\n## Review notes\nNeed client confirmation.';pg.fill('#draft',edited);pg.click('#previewView');assert 'Review notes' in pg.locator('#draftPreview').inner_text();pg.screenshot(path=str(root.parent/'unfog-v0.7-focus.png'))
    pg.keyboard.press('Escape');pg.wait_for_function("!document.getElementById('focusDialog').open && document.getElementById('brief').contains(document.getElementById('draft'))")
    assert pg.locator('#draft').input_value()==edited;assert pg.locator('#draftPreview').is_visible();assert pg.evaluate('document.activeElement.id')=='focusEditor'
    pg.click('#editView');pg.click('#focusEditor');pg.evaluate("document.execCommand=(cmd)=>{if(cmd==='copy'){window.__copied=document.activeElement.value;return true}return false}");pg.click('#copyDraft');assert pg.evaluate('window.__copied')==edited;assert pg.locator('#focusDialog #toast').is_visible()
    for w in [320,390,768,1024,1440]:
        pg.set_viewport_size({'width':w,'height':844});assert pg.locator('#focusDialog').evaluate('el=>el.scrollWidth<=el.clientWidth'),w
    pg.set_viewport_size({'width':390,'height':844});pg.screenshot(path=str(root.parent/'unfog-v0.7-mobile-focus.png'));pg.click('#exitFocus');pg.wait_for_function("!document.body.classList.contains('focus-open')")
    pg.click('#tab-map');
    for w in [320,390,768,1024,1440]:
        pg.set_viewport_size({'width':w,'height':844});assert pg.evaluate('document.documentElement.scrollWidth<=innerWidth'),w
    pg.set_viewport_size({'width':390,'height':844});pg.locator('#scopeGraph').scroll_into_view_if_needed();pg.screenshot(path=str(root.parent/'unfog-v0.7-mobile-map.png'))
    assert pg.locator('#mapInspector').evaluate('el=>getComputedStyle(el).animationName')=='none'
    pg.click('#reset');assert pg.locator('#scopeGraph').locator('button').count()==0
    pg.click('#example');pg.click('#analyze');pg.click('#tab-map');assert pg.locator('#mapCount').inner_text().startswith('12 records')
    assert not errors,errors;b.close()
print('PASS: scope map record totals, category selection, source highlights, open/confirmed filters, missing evidence, focus modal, edit/preview preservation, Escape/focus restoration, mocked clipboard, 5 widths per view, reduced motion, reset and reanalysis')
