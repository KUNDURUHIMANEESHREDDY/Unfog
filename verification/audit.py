from pathlib import Path
from playwright.sync_api import sync_playwright
import json
root=Path(__file__).resolve().parent.parent/'unfog-v0.15'
html=(root/'Unfog.html').read_text()
report={}
with sync_playwright() as p:
 b=p.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);ctx=b.new_context(viewport={'width':1440,'height':1000},reduced_motion='reduce');pg=ctx.new_page();pg.on('dialog',lambda d:d.accept());pg.set_content(html);cdp=ctx.new_cdp_session(pg)
 def check(name):
  nodes=cdp.send('Accessibility.getFullAXTree')['nodes']; roles={'button','link','textbox','checkbox','combobox','slider','tab','menuitem','radio','switch','spinbutton','searchbox'}; active=[n for n in nodes if not n.get('ignored') and n.get('role',{}).get('value') in roles];bad=[]
  for n in active:
   if not n.get('name',{}).get('value','').strip():
    try:
     d=cdp.send('DOM.describeNode',{'backendNodeId':n['backendDOMNodeId']})['node'];bad.append({'role':n['role']['value'],'tag':d['nodeName'],'attributes':d.get('attributes',[])})
    except Exception:bad.append({'role':n['role']['value']})
  report[name]={'named_controls':len(active)-len(bad),'total_controls':len(active),'unnamed':bad}
 check('landing');pg.click('#landingTour');check('onboarding');pg.keyboard.press('Escape');pg.click('#example');pg.click('#analyze');check('review');pg.click('#tab-brief');check('document');pg.click('#toggleDocReview');check('revision_desk');pg.click('#toggleHistory');check('history');pg.click('#tab-map');check('canvas');pg.click('#openLibrary');check('library');pg.click('[data-library=settings]');check('settings');b.close()
print(json.dumps(report,indent=2));(Path(__file__).parent/'accessibility-names.json').write_text(json.dumps(report,indent=2))
