"""Local UI smoke test; synthetic test packet only, never independent gold."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import json,hashlib,tempfile
root=Path(__file__).resolve().parent
source='Build a diary.\r\nMaybe add charts. 😀'
packet={'reviewer':'','cases':[{'id':'synthetic-ui-test','source':source,'sourceHash':hashlib.sha256(source.encode()).hexdigest(),'completed':False,'records':[],'forbidden':[]}]}
with tempfile.TemporaryDirectory() as temp, sync_playwright() as p:
    f=Path(temp)/'packet.json';f.write_text(json.dumps(packet))
    browser=p.chromium.launch(executable_path='/usr/bin/chromium',headless=True,args=['--no-sandbox'])
    page=browser.new_page(accept_downloads=True)
    external=[];page.on('request',lambda req:external.append(req.url) if req.url.startswith(('http:','https:')) else None)
    page.set_content((root/'reviewer.html').read_text())
    page.locator('#file').set_input_files(str(f));page.locator('#caseTitle').wait_for()
    page.locator('#reviewer').fill('reviewer-test')
    page.locator('#export').click();assert 'Incomplete' in page.locator('#notice').inner_text()
    page.locator('#source').evaluate('(el)=>{el.focus();el.setSelectionRange(0,14)}')
    page.locator('#field').select_option('Deliverable');page.locator('#add').click()
    assert 'Build a diary.' in page.locator('#annotations').inner_text()
    page.locator('#status').select_option('unclear');page.locator('#field').select_option('Features')
    page.locator('#source').evaluate('(el)=>{el.focus();el.setSelectionRange(15,32)}')
    page.locator('#add').click()
    assert 'Maybe add charts.' in page.locator('#annotations').inner_text()
    page.locator('#affirm').check();page.locator('#complete').click()
    with page.expect_download() as d:page.locator('#export').click()
    result=json.loads(Path(d.value.path()).read_text());c=result['cases'][0]
    assert result['reviewer']=='reviewer-test' and c['completed'] and c['source']==source
    assert c['records'][0]['evidence']=='Build a diary.' and c['records'][1]['evidence']=='Maybe add charts.'
    assert c['records'][1]['span']==[16,33] and not external
    browser.close()
print('PASS: local reviewer upload, exact CRLF offsets, annotation, completion, download, no HTTP requests')
