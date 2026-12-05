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
    page.click('#example');page.click('#analyze');row=page.locator('.record').first;expand=row.locator('.record-expand');detail=row.locator('.record-detail')
    assert not detail.is_visible();expand.click();assert detail.is_visible() and expand.get_attribute('aria-expanded')=='true';assert 'Exact source characters' in detail.inner_text();expand.click();assert not detail.is_visible()
    row.locator('.jump').click();assert page.locator('#source mark').count()==1
    page.click('[data-filter=missing]');missing=page.locator('.record:visible').first;missing.locator('.record-expand').click();assert 'Await an explicit client decision' in missing.locator('.record-detail').inner_text();page.click('[data-filter=all]')
    page.locator('#evidence').scroll_into_view_if_needed();page.screenshot(path=str(root.parent/'unfog-v0.9-requirements.png'))
    page.click('#tab-map');page.click('#fitMap');page.locator('#scopeGraph').scroll_into_view_if_needed()
    n=page.locator('[data-map-field="Deliverable"]');position=lambda: n.evaluate('el=>[parseFloat(el.style.left),parseFloat(el.style.top)]');edge=page.locator('.canvas-links path[data-field="Deliverable"]');before=position();edge_before=edge.get_attribute('d');mini_before=page.locator('#minimapNodes').inner_html();box=n.bounding_box();x=box['x']+box['width']/2;y=box['y']+box['height']/2
    page.mouse.move(x,y);page.mouse.down();page.mouse.move(x+25,y+25,steps=6);page.mouse.up();assert position()!=before,(position(),before);assert edge.get_attribute('d')!=edge_before;assert page.locator('#minimapNodes').inner_html()!=mini_before
    moved=position();n.focus();page.keyboard.press('Alt+ArrowRight');assert position()[0]>moved[0];moved=position();page.click('[data-map-filter=confirmed]');page.click('[data-map-filter=all]');assert position()==moved
    page.click('#zoomIn');v=page.locator('#minimapViewport');old=v.get_attribute('x');world=page.locator('.canvas-world');old_transform=world.evaluate('el=>el.style.transform');m=page.locator('#minimap').bounding_box();page.mouse.click(m['x']+m['width']*.85,m['y']+m['height']*.2);assert old_transform!=world.evaluate('el=>el.style.transform');assert v.get_attribute('x')!=old
    page.click('#minimapCenter');page.click('#fitMap');page.click('#resetLayout');assert position()==before;page.screenshot(path=str(root.parent/'unfog-v0.9-canvas.png'))
    page.click('#tab-brief');draft=page.locator('#draft');page.fill('#draft','Heading');draft.evaluate('el=>el.setSelectionRange(0,7)');page.click('[data-format=subheading]');assert draft.input_value()=='### Heading'
    page.fill('#draft','One\nTwo');draft.evaluate('el=>el.setSelectionRange(0,7)');page.click('[data-format=ordered]');assert draft.input_value()=='1. One\n2. Two'
    for mode,expected in [('quote','> Text'),('code','`Text`'),('strike','~~Text~~')]:
        page.fill('#draft','Text');draft.evaluate('el=>el.setSelectionRange(0,4)');page.click(f'[data-format={mode}]');assert draft.input_value()==expected
    page.fill('#draft','# Brief\n\n## Scope\nA **clear** brief.\n\n> Confirm with client.\n\n1. First\n2. Second\n\n~~Pending~~ `ID-01`\n');draft.evaluate('el=>el.setSelectionRange(el.value.length,el.value.length)');page.click('[data-format=rule]');page.click('[data-format=table]');text=draft.input_value();assert '| Requirement | Decision |' in text
    page.click('#previewView');assert page.locator('#draftPreview table th').count()==2;assert page.locator('#draftPreview table td').count()==2;assert page.locator('#draftPreview hr').count()==1;assert page.locator('#draftPreview del').inner_text()=='Pending';assert page.locator('#draftPreview code').inner_text()=='ID-01';assert page.locator('#draftPreview ol li').count()==2;assert page.locator('#draftPreview blockquote').inner_text()=='Confirm with client.';assert page.locator('[data-format=table]').is_disabled()
    page.click('#focusEditor');page.screenshot(path=str(root.parent/'unfog-v0.9-document.png'));page.click('#presentBrief');slide=page.locator('#presentationSlide');assert slide.evaluate('el=>getComputedStyle(el).animationName')=='none';page.emulate_media(reduced_motion='no-preference');page.keyboard.press('ArrowRight');assert slide.evaluate('el=>getComputedStyle(el).animationName')=='cinema-forward';page.keyboard.press('ArrowLeft');assert slide.evaluate('el=>getComputedStyle(el).animationName')=='cinema-back';page.wait_for_timeout(650);page.screenshot(path=str(root.parent/'unfog-v0.9-presentation.png'));page.keyboard.press('End');assert page.locator('#presentationTitle').inner_text()=='Scope';assert page.locator('#presentationSlide table th').count()==2;assert page.locator('#presentationSlide ol li').count()==2;page.keyboard.press('Escape');page.wait_for_function("!document.getElementById('presentationDialog').open");assert draft.input_value()==text;page.keyboard.press('Escape');page.wait_for_function("!document.getElementById('focusDialog').open");page.click('#tab-map')
    for w in [320,390,768,1024,1440]:
        page.set_viewport_size({'width':w,'height':844});assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),w
        assert page.locator('#minimapPanel').is_visible();page.click('#tab-brief');assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),w;page.click('#tab-map')
    page.set_viewport_size({'width':390,'height':844});page.click('#fitMap');page.locator('#scopeGraph').scroll_into_view_if_needed();page.screenshot(path=str(root.parent/'unfog-v0.9-mobile.png'))
    assert not errors,errors;browser.close()
print('PASS: record expansion, source link, draggable and keyboard-movable nodes, edge/minimap tracking, filter persistence, reset, minimap navigation, seven formatting controls, safe formatted preview, directional presentation/reduced motion, 5 widths, draft preservation')
