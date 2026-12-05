from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
html=(root/'index.html').read_text()
for path in ['modules/briefcompiler.js','engine.js','app.js']:
    html=html.replace(f'<script src="{path}"></script>',f'<script>{(root/path).read_text()}</script>')
with sync_playwright() as p:
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    page=browser.new_page(viewport={'width':1440,'height':1000},reduced_motion='reduce'); errors=[]
    page.on('pageerror',lambda e:errors.append(str(e)));page.on('dialog',lambda d:d.accept());page.set_content(html)
    page.click('#example');page.click('#analyze');page.click('#tab-map')
    page.wait_for_function("document.querySelector('.canvas-world').style.transform.includes('scale')")
    page.locator('#scopeGraph').scroll_into_view_if_needed()
    getzoom=lambda: int(page.locator('#zoomLevel').inner_text().rstrip('%'))
    transform=lambda: page.locator('.canvas-world').evaluate('el=>el.style.transform')
    initial=getzoom();page.click('#zoomIn');assert getzoom()>initial
    page.click('#zoomOut');assert abs(getzoom()-initial)<=1
    page.click('#fitMap');before=transform();v=page.locator('#scopeGraph').bounding_box();x=v['x']+8;y=v['y']+8
    page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+36,y+28,steps=5);page.mouse.up();assert transform()!=before
    page.focus('#scopeGraph');before=transform();page.keyboard.press('ArrowRight');assert transform()!=before
    before=getzoom();page.keyboard.press('+');assert getzoom()>before
    page.keyboard.press('Home');assert getzoom()==initial
    page.mouse.move(v['x']+v['width']/2,v['y']+v['height']/2);page.keyboard.down('Control');page.mouse.wheel(0,-100);page.keyboard.up('Control');page.wait_for_function(f"parseInt(document.getElementById('zoomLevel').textContent)>{initial}")
    page.click('#fitMap');page.click('[data-map-field="Deliverable"]');assert page.locator('#mapInspector h3').inner_text()=='Deliverable'
    page.click('#mapInspector button');assert page.locator('#source mark').inner_text()=='e-commerce website'
    page.locator('#scopeGraph').scroll_into_view_if_needed();page.screenshot(path=str(root.parent/'unfog-v0.8-canvas.png'))
    page.click('#tab-brief');draft=page.locator('#draft').input_value();extra='\n\n## Client notes\nA revised sentence.\n\n## Final approval\nPending.';page.fill('#draft',draft+extra)
    page.get_by_role('button',name='Client notes',exact=True).click();assert page.locator('#draft').evaluate('el=>el.value.slice(el.selectionStart,el.selectionEnd)')=='## Client notes'
    page.click('#previewView');page.get_by_role('button',name='Final approval',exact=True).click();assert page.locator('.outline-link[aria-current=true]').inner_text()=='Final approval'
    page.click('#focusEditor');assert page.locator('#focusContent #documentOutline').is_visible();page.screenshot(path=str(root.parent/'unfog-v0.8-outline.png'))
    page.click('#presentBrief');assert page.locator('#presentationDialog').evaluate('el=>el.open');assert page.locator('#presentationTitle').inner_text()=='Clarity before commitment.'
    page.screenshot(path=str(root.parent/'unfog-v0.8-presentation.png'))
    page.keyboard.press('ArrowRight');assert page.locator('#presentationTitle').inner_text()=='Original request';assert 'e-commerce website' in page.locator('#presentationSlide').inner_text()
    page.keyboard.press('End');assert page.locator('#presentationTitle').inner_text()=='Final approval';assert 'Pending.' in page.locator('#presentationSlide').inner_text();assert page.locator('#nextSlide').is_disabled()
    for w in [320,390,768,1024,1440]:
        page.set_viewport_size({'width':w,'height':844});assert page.locator('#presentationDialog').evaluate('el=>el.scrollWidth<=el.clientWidth'),w
    page.set_viewport_size({'width':390,'height':844});page.keyboard.press('Home');page.screenshot(path=str(root.parent/'unfog-v0.8-mobile-presentation.png'))
    page.keyboard.press('Escape');page.wait_for_function("!document.getElementById('presentationDialog').open");assert page.locator('#focusDialog').evaluate('el=>el.open');assert page.locator('#draft').input_value()==draft+extra
    page.keyboard.press('Escape');page.wait_for_function("!document.getElementById('focusDialog').open")
    page.click('#tab-map')
    for w in [320,390,768,1024,1440]:
        page.set_viewport_size({'width':w,'height':844});assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),w
    page.set_viewport_size({'width':390,'height':844});page.locator('#scopeGraph').scroll_into_view_if_needed();page.screenshot(path=str(root.parent/'unfog-v0.8-mobile-canvas.png'))
    assert not errors,errors;browser.close()
print('PASS: zoom buttons, fit, drag pan, keyboard pan/zoom, Ctrl-wheel, node/source selection, outline edit/preview/focus navigation, presentation content/keyboard/escape, five widths, draft preservation')
