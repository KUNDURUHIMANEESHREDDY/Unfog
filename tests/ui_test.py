from pathlib import Path
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
html=(root/'index.html').read_text()
for path in ['modules/briefcompiler.js','engine.js','app.js']:
    html=html.replace(f'<script src="{path}"></script>',f'<script>{(root/path).read_text()}</script>')
with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox'])
    pg=b.new_page(viewport={'width':1440,'height':900},reduced_motion='reduce')
    errors=[];pg.on('pageerror',lambda e:errors.append(str(e)));pg.on('dialog',lambda d:d.accept())
    pg.set_content(html)
    pg.screenshot(path=str(root.parent/'unfog-v0.7-empty.png'))
    pg.click('#example');pg.click('#analyze')
    pg.click('[data-filter=confirmed]');assert pg.locator('.record:visible').count()==2
    pg.click('.jump:visible >> nth=0');assert pg.locator('#source mark').inner_text()=='e-commerce website'
    assert pg.locator('#source').inner_text()==pg.locator('#request').input_value()
    pg.screenshot(path=str(root.parent/'unfog-v0.7-desktop.png'))
    pg.click('#clearHighlight');assert pg.locator('#source mark').count()==0
    pg.click('[data-filter=missing]');assert pg.locator('.record:visible').count()==int(pg.locator('#missingCount').inner_text())
    pg.click('[data-filter=all]');assert pg.locator('.record:visible').count()==12
    pg.locator('#tab-evidence').focus();pg.keyboard.press('ArrowRight');assert pg.locator('#questions').is_visible();assert pg.locator('#tab-questions').get_attribute('aria-selected')=='true'
    pg.keyboard.press('End');assert pg.locator('#brief').is_visible();assert pg.locator('#stepBrief').evaluate("el=>el.classList.contains('current')")
    pg.screenshot(path=str(root.parent/'unfog-v0.7-editor.png'))
    for w in (320,390,768,1024,1440):
        pg.set_viewport_size({'width':w,'height':844});assert pg.evaluate('document.documentElement.scrollWidth<=innerWidth'),w
    pg.set_viewport_size({'width':390,'height':844});pg.click('#tab-evidence');pg.evaluate('scrollTo(0,0)');pg.screenshot(path=str(root.parent/'unfog-v0.7-mobile.png'))
    pg.select_option('#mode','qwen');assert '12,000' in pg.locator('#count').inner_text();pg.select_option('#mode','rules');assert '20,000' in pg.locator('#count').inner_text()
    pg.click('#reset');assert pg.locator('#stepInput').evaluate("el=>el.classList.contains('current')")
    assert not errors,errors
    b.close()
print('PASS: filters, exact source highlighting and clearing, keyboard tabs, progress steps, mode counter, 5 responsive widths, reset, no JS errors')
